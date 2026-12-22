/**
 * Farm paliers: collection debit, slowing factor, seeded table, admin writes and closed RLS.
 * Runs against the local Supabase: npm run test:integration.
 */
import { afterAll, describe, expect, it } from "vitest";
import {
  addTeamMember,
  admin,
  cleanup,
  createCard,
  createPlayer,
  grantCard,
  ledgerOf,
  setAwayFor,
  uniqueName,
  visitor,
  type Player,
} from "./supabase";

afterAll(cleanup);

type PalierRow = {
  id: number;
  threshold_coins_per_hour: number;
  factor: number;
  name_fr: string;
  name_en: string;
};

async function paliers(): Promise<PalierRow[]> {
  const { data, error } = await admin
    .from("farm_paliers")
    .select("id, threshold_coins_per_hour, factor, name_fr, name_en")
    .order("id");
  if (error) throw error;
  return (data as PalierRow[]).map((row) => ({ ...row, factor: Number(row.factor) }));
}

async function sync(player: Player) {
  const { data, error } = await player.client.rpc("sync_user_economy", { p_user_id: player.id });
  if (error) throw error;
  return { accrued: Number(data.accrued), delta_seconds: Number(data.delta_seconds) };
}

async function playerWithHourlyDebit(coinsPerHour: number, copies = 1): Promise<Player> {
  const player = await createPlayer();
  await grantCard(player.id, await createCard("common", coinsPerHour / 3600), copies);
  return player;
}

async function superAdmin(): Promise<Player> {
  const member = await createPlayer({ display_name: uniqueName("Chef palier") });
  await addTeamMember(member.id, "super_admin");
  return member;
}

describe("seeded farm paliers", () => {
  it("ships the six default paliers of the spec", async () => {
    expect(await paliers()).toEqual([
      {
        id: 1,
        threshold_coins_per_hour: 250,
        factor: 0.95,
        name_fr: "Naturaliste",
        name_en: "Naturalist",
      },
      {
        id: 2,
        threshold_coins_per_hour: 550,
        factor: 0.9,
        name_fr: "Zoologiste",
        name_en: "Zoologist",
      },
      {
        id: 3,
        threshold_coins_per_hour: 1000,
        factor: 0.83,
        name_fr: "Écologue",
        name_en: "Ecologist",
      },
      { id: 4, threshold_coins_per_hour: 1600, factor: 0.75, name_fr: "Vigie", name_en: "Lookout" },
      { id: 5, threshold_coins_per_hour: 2400, factor: 0.66, name_fr: "Guide", name_en: "Guide" },
      {
        id: 6,
        threshold_coins_per_hour: 3300,
        factor: 0.56,
        name_fr: "Biologiste",
        name_en: "Biologist",
      },
    ]);
  });
});

describe("farm paliers (sync_user_economy)", () => {
  it("credits a player without cards at factor 1 and writes no palier", async () => {
    const player = await createPlayer();
    await setAwayFor(player.id, 3600);
    const result = await sync(player);
    expect(result.accrued).toBe(0);
  });

  it("farms at factor 1 while collection debit stays strictly below 250 coins/hour", async () => {
    const player = await playerWithHourlyDebit(249);
    await setAwayFor(player.id, 3600);
    const result = await sync(player);
    expect(result.accrued).toBe(Math.floor((249 / 3600) * result.delta_seconds * 1));
    const [row] = await ledgerOf(player.id, "farm_accrual");
    expect(row.metadata).toMatchObject({ palier_factor: 1 });
  });

  it("counts two copies of a species once in collection debit", async () => {
    const player = await playerWithHourlyDebit(249, 2);
    await setAwayFor(player.id, 3600);
    const result = await sync(player);
    const [row] = await ledgerOf(player.id, "farm_accrual");
    expect(Number(row.metadata.farm_rate_per_sec)).toBeCloseTo(249 / 3600, 6);
    expect(row.metadata).toMatchObject({ palier_factor: 1 });
    expect(result.accrued).toBeGreaterThan(0);
  });

  it("applies only the highest held palier factor, including skipped paliers", async () => {
    const player = await playerWithHourlyDebit(1000);
    await setAwayFor(player.id, 3600);
    const result = await sync(player);
    expect(result.accrued).toBe(Math.floor((1000 / 3600) * result.delta_seconds * 0.83));
    const [row] = await ledgerOf(player.id, "farm_accrual");
    expect(row.metadata).toMatchObject({ palier_factor: 0.83 });
  });

  it("drops the palier factor as soon as debit falls below the threshold", async () => {
    const player = await playerWithHourlyDebit(252);
    const cardId = (
      await admin.from("user_cards").select("card_id").eq("user_id", player.id).single()
    ).data!.card_id as string;
    await admin.from("user_cards").delete().eq("user_id", player.id).eq("card_id", cardId);
    await grantCard(player.id, await createCard("common", 249 / 3600), 1);
    await setAwayFor(player.id, 3600);
    await sync(player);
    const [row] = await ledgerOf(player.id, "farm_accrual");
    expect(row.metadata).toMatchObject({ palier_factor: 1 });
  });

  it("does not move a palier when the global farm multiplier changes", async () => {
    const player = await playerWithHourlyDebit(252);
    const { data: original } = await admin
      .from("economy_config")
      .select("value")
      .eq("key", "farm_global_multiplier")
      .single();
    await admin.from("economy_config").update({ value: 2 }).eq("key", "farm_global_multiplier");
    try {
      await setAwayFor(player.id, 3600);
      await sync(player);
      const [row] = await ledgerOf(player.id, "farm_accrual");
      expect(row.metadata).toMatchObject({ palier_factor: 0.95, multiplier: 2 });
    } finally {
      await admin
        .from("economy_config")
        .update({ value: original!.value })
        .eq("key", "farm_global_multiplier");
    }
  });

  it("applies the current palier factor to the whole lazy interval, capped at 3 hours", async () => {
    const player = await playerWithHourlyDebit(3300);
    await setAwayFor(player.id, 4 * 3600);
    const result = await sync(player);
    expect(result.accrued).toBe(Math.floor((3300 / 3600) * 3 * 3600 * 0.56));
  });
});

describe("farm_paliers access", () => {
  it("cannot be read or written by a visitor or a player", async () => {
    const player = await createPlayer();
    for (const client of [visitor, player.client]) {
      const read = await client.from("farm_paliers").select("id");
      expect(read.error?.code).toBe("42501");
      const write = await client.from("farm_paliers").update({ factor: 1 }).eq("id", 1);
      expect(write.error?.code).toBe("42501");
    }
  });
});

describe("admin_set_farm_palier", () => {
  it("changes a palier, writes history, and can be restored", async () => {
    const author = await superAdmin();
    const before = (await paliers())[0];
    const { error } = await admin.rpc("admin_set_farm_palier", {
      p_id: 1,
      p_threshold: 260,
      p_factor: 0.94,
      p_name_fr: "Naturaliste",
      p_name_en: "Naturalist",
      p_author_id: author.id,
      p_restored_from: null,
    });
    expect(error).toBeNull();
    expect((await paliers())[0]).toMatchObject({ threshold_coins_per_hour: 260, factor: 0.94 });

    const { data: history } = await admin
      .from("admin_setting_changes")
      .select("id, scope, target, field, old_value, new_value")
      .eq("author_id", author.id)
      .order("id");
    expect(history).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          scope: "farm_palier",
          target: "1",
          field: "threshold_coins_per_hour",
          old_value: 250,
          new_value: 260,
        }),
      ]),
    );

    const restore = await admin.rpc("admin_set_farm_palier", {
      p_id: 1,
      p_threshold: before.threshold_coins_per_hour,
      p_factor: before.factor,
      p_name_fr: before.name_fr,
      p_name_en: before.name_en,
      p_author_id: author.id,
      p_restored_from: history![0].id,
    });
    expect(restore.error).toBeNull();
    expect((await paliers())[0]).toMatchObject({
      threshold_coins_per_hour: 250,
      factor: 0.95,
    });
  });

  it("refuses a threshold that is not strictly increasing, without writing", async () => {
    const author = await superAdmin();
    const before = await paliers();
    const { error } = await admin.rpc("admin_set_farm_palier", {
      p_id: 2,
      p_threshold: 250,
      p_factor: 0.9,
      p_name_fr: "Zoologiste",
      p_name_en: "Zoologist",
      p_author_id: author.id,
    });
    expect(error?.message).toContain("out_of_range");
    expect(await paliers()).toEqual(before);
  });

  it("refuses a factor above the previous palier, without writing", async () => {
    const author = await superAdmin();
    const before = await paliers();
    const { error } = await admin.rpc("admin_set_farm_palier", {
      p_id: 2,
      p_threshold: 550,
      p_factor: 0.96,
      p_name_fr: "Zoologiste",
      p_name_en: "Zoologist",
      p_author_id: author.id,
    });
    expect(error?.message).toContain("out_of_range");
    expect(await paliers()).toEqual(before);
  });

  it("clears a chosen tag whose palier is no longer held after a threshold change", async () => {
    const author = await superAdmin();
    const player = await playerWithHourlyDebit(252);
    await admin.from("player_palier_tags").update({ palier_id: 1 }).eq("user_id", player.id);

    const { error } = await admin.rpc("admin_set_farm_palier", {
      p_id: 1,
      p_threshold: 400,
      p_factor: 0.95,
      p_name_fr: "Naturaliste",
      p_name_en: "Naturalist",
      p_author_id: author.id,
    });
    expect(error).toBeNull();

    const { data } = await admin
      .from("player_palier_tags")
      .select("palier_id")
      .eq("user_id", player.id)
      .single();
    expect(data?.palier_id).toBeNull();

    await admin.rpc("admin_set_farm_palier", {
      p_id: 1,
      p_threshold: 250,
      p_factor: 0.95,
      p_name_fr: "Naturaliste",
      p_name_en: "Naturalist",
      p_author_id: author.id,
    });
  });
});

describe("set_player_palier_tag", () => {
  it("stores a held palier and refuses one that is not held", async () => {
    const player = await playerWithHourlyDebit(252);
    const ok = await admin.rpc("set_player_palier_tag", { p_user_id: player.id, p_palier_id: 1 });
    expect(ok.error).toBeNull();
    const { data } = await admin
      .from("player_palier_tags")
      .select("palier_id")
      .eq("user_id", player.id)
      .single();
    expect(data?.palier_id).toBe(1);

    const refused = await admin.rpc("set_player_palier_tag", {
      p_user_id: player.id,
      p_palier_id: 2,
    });
    expect(refused.error?.message).toContain("palier_not_held");
  });

  it("clears a chosen tag as soon as the binder no longer holds that palier", async () => {
    const player = await playerWithHourlyDebit(252);
    await admin.rpc("set_player_palier_tag", { p_user_id: player.id, p_palier_id: 1 });
    await admin.from("user_cards").delete().eq("user_id", player.id);
    const { data } = await admin
      .from("player_palier_tags")
      .select("palier_id")
      .eq("user_id", player.id)
      .single();
    expect(data?.palier_id).toBeNull();
  });

  it("cannot be called by a player with their own client", async () => {
    const player = await createPlayer();
    const { error } = await player.client.rpc("set_player_palier_tag", {
      p_user_id: player.id,
      p_palier_id: null,
    });
    expect(error?.code).toBe("42501");
  });
});
