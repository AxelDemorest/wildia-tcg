/**
 * Who can read and write each table and storage bucket through the public API: a visitor
 * (anon key, not signed in), the player who owns the data, and another player.
 * Policies are listed in docs/security.md. Runs against the local Supabase:
 * npm run test:integration.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseBoosterShopOffer } from "@/lib/boosters/shop";
import {
  addTeamMember,
  admin,
  cleanup,
  createBooster,
  createCard,
  createPlayer,
  giveCoins,
  grantCard,
  referralCodeOf,
  visitor,
  waitForShopWindowMargin,
  setShopSlot,
  type Player,
} from "./supabase";

let owner: Player;
let other: Player;
let publicPlayer: Player;
let cardId: string;
let activeBoosterId: string;
let inactiveBoosterId: string;

beforeAll(async () => {
  [owner, other, publicPlayer] = await Promise.all([
    createPlayer(),
    createPlayer(),
    createPlayer(),
  ]);
  await admin.from("profiles").update({ is_public: false }).eq("id", owner.id);
  await admin.from("profiles").update({ is_public: true }).eq("id", publicPlayer.id);

  cardId = await createCard("common");
  const translation = await admin
    .from("card_translations")
    .insert({ card_id: cardId, locale: "fr", name: "Carte de test", description: "Test" });
  if (translation.error) throw translation.error;
  activeBoosterId = await createBooster({ common: 1 }, 100);
  inactiveBoosterId = await createBooster({ common: 1 }, 100, false);

  // The owner gets a row in every table that belongs to a player.
  await grantCard(owner.id, cardId);
  await giveCoins(owner.id, 1000);

  // ... and an offre boutique, stored by its first read (not split by a window change).
  await waitForShopWindowMargin(30);
  const offer = await owner.client.rpc("get_booster_shop_offer");
  if (offer.error) throw offer.error;

  // ... one emplacement of it opened, so it carries opened_at and draw_id.
  const windowIndex = parseBoosterShopOffer(offer.data).windowIndex;
  await setShopSlot(owner.id, windowIndex, 0, activeBoosterId);
  const slot = await owner.client.rpc("open_booster_shop_slot", {
    p_window_index: windowIndex,
    p_slot_index: 0,
  });
  if (slot.error) throw slot.error;
}, 45_000);

afterAll(cleanup);

async function snapshot(table: string, column: string, value: string): Promise<string> {
  const { data, error } = await admin.from(table).select("*").eq(column, value);
  if (error) throw error;
  return JSON.stringify(data.map((row) => JSON.stringify(row)).sort());
}

async function visibleCount(
  client: SupabaseClient,
  table: string,
  column: string,
  value: string,
): Promise<number> {
  const { data, error } = await client.from(table).select("*").eq(column, value);
  return error ? 0 : data.length;
}

type Row = Record<string, unknown>;
type OwnedTableCase = { table: string; insert: () => Row; update: () => Row };
type GameDataCase = {
  table: string;
  key: string;
  id: () => string;
  insert: () => Row;
  update: Row;
};

describe.each<OwnedTableCase>([
  {
    table: "user_cards",
    insert: () => ({ user_id: owner.id, card_id: cardId, quantity: 99 }),
    update: () => ({ quantity: 99 }),
  },
  {
    table: "user_card_grants",
    insert: () => ({ user_id: owner.id, card_id: cardId, quantity: 99, source: "api" }),
    update: () => ({ quantity: 99 }),
  },
  {
    table: "currency_ledger",
    insert: () => ({ user_id: owner.id, amount: 1_000_000, type: "admin_adjust" }),
    update: () => ({ amount: 1_000_000 }),
  },
  {
    table: "draw_logs",
    insert: () => ({ user_id: owner.id, booster_id: activeBoosterId, results: [], roll_seed: "x" }),
    update: () => ({ results: [] }),
  },
  {
    table: "booster_shop_slots",
    insert: () => ({
      user_id: owner.id,
      window_index: 0,
      slot_index: 0,
      booster_id: activeBoosterId,
    }),
    // Also "un-exhausts" the opened emplacement: a player must not get it back that way.
    update: () => ({ booster_id: inactiveBoosterId, opened_at: null, draw_id: null }),
  },
  {
    // The version accepted (CYR-103): recorded by createPlayer, written by the server only.
    table: "legal_acceptances",
    insert: () => ({ user_id: owner.id, version: "2026-01-01" }),
    update: () => ({ version: "2026-01-01" }),
  },
  {
    table: "player_tutorials",
    insert: () => ({ user_id: owner.id }),
    update: () => ({ completed_at: "2026-01-01T00:00:00.000Z" }),
  },
])("$table: a player's own rows", ({ table, insert, update }) => {
  it("are visible to their owner only", async () => {
    const total = await visibleCount(admin, table, "user_id", owner.id);
    expect(total).toBeGreaterThan(0);

    expect(await visibleCount(owner.client, table, "user_id", owner.id)).toBe(total);
    expect(await visibleCount(other.client, table, "user_id", owner.id)).toBe(0);
    expect(await visibleCount(visitor, table, "user_id", owner.id)).toBe(0);
  });

  it("cannot be added, changed or deleted through the API, even by their owner", async () => {
    const before = await snapshot(table, "user_id", owner.id);

    for (const client of [owner.client, other.client, visitor]) {
      const inserted = await client.from(table).insert(insert());
      expect(inserted.error?.code).toBe("42501");
      await client.from(table).update(update()).eq("user_id", owner.id);
      await client.from(table).delete().eq("user_id", owner.id);
    }

    expect(await snapshot(table, "user_id", owner.id)).toBe(before);
  });
});

describe.each<GameDataCase>([
  {
    table: "cards",
    key: "id",
    id: () => cardId,
    insert: () => ({ slug: `hack-${randomUUID()}`, rarity: "mythic", farm_rate_base: 1000 }),
    update: { farm_rate_base: 1000 },
  },
  {
    table: "card_translations",
    key: "card_id",
    id: () => cardId,
    insert: () => ({ card_id: cardId, locale: "en", name: "Hack", description: "Hack" }),
    update: { name: "Hack" },
  },
  {
    table: "booster_definitions",
    key: "id",
    id: () => activeBoosterId,
    insert: () => ({ slug: `hack-${randomUUID()}`, cost_coins: 1, rarity_weights: { mythic: 1 } }),
    update: { cost_coins: 1 },
  },
  {
    table: "economy_config",
    key: "key",
    id: () => "farm_global_multiplier",
    insert: () => ({ key: `hack-${randomUUID()}`, value: 1000 }),
    update: { value: 1000 },
  },
])("$table: game data", ({ table, key, id, insert, update }) => {
  it("is readable by everyone", async () => {
    expect(await visibleCount(visitor, table, key, id())).toBeGreaterThan(0);
    expect(await visibleCount(owner.client, table, key, id())).toBeGreaterThan(0);
  });

  it("cannot be added, changed or deleted through the API", async () => {
    const before = await snapshot(table, key, id());

    for (const client of [owner.client, visitor]) {
      const inserted = await client.from(table).insert(insert());
      expect(inserted.error?.code).toBe("42501");
      await client.from(table).update(update).eq(key, id());
      await client.from(table).delete().eq(key, id());
    }

    expect(await snapshot(table, key, id())).toBe(before);
  });
});

describe("booster_definitions", () => {
  it("hides inactive boosters from players and visitors", async () => {
    expect(await visibleCount(visitor, "booster_definitions", "id", inactiveBoosterId)).toBe(0);
    expect(await visibleCount(owner.client, "booster_definitions", "id", inactiveBoosterId)).toBe(
      0,
    );
  });
});

describe("profiles", () => {
  it("shows a private profile to its owner only", async () => {
    expect(await visibleCount(owner.client, "profiles", "id", owner.id)).toBe(1);
    expect(await visibleCount(other.client, "profiles", "id", owner.id)).toBe(0);
    expect(await visibleCount(visitor, "profiles", "id", owner.id)).toBe(0);
  });

  it("shows a public profile to everyone", async () => {
    expect(await visibleCount(other.client, "profiles", "id", publicPlayer.id)).toBe(1);
    expect(await visibleCount(visitor, "profiles", "id", publicPlayer.id)).toBe(1);
  });

  it("cannot be edited by anyone but its owner", async () => {
    const before = await snapshot("profiles", "id", publicPlayer.id);

    for (const client of [other.client, visitor]) {
      await client.from("profiles").update({ display_name: "Hack" }).eq("id", publicPlayer.id);
    }

    expect(await snapshot("profiles", "id", publicPlayer.id)).toBe(before);
  });

  it("cannot be created or deleted through the API", async () => {
    const before = await snapshot("profiles", "id", owner.id);

    const inserted = await owner.client.from("profiles").insert({ id: randomUUID() });
    expect(inserted.error?.code).toBe("42501");
    await owner.client.from("profiles").delete().eq("id", owner.id);
    await visitor.from("profiles").delete().eq("id", owner.id);

    expect(await snapshot("profiles", "id", owner.id)).toBe(before);
  });
});

describe("a super administrateur's public profile", () => {
  // 20261219150000 hides it from players; 20261219160000 dropped the policies that let team
  // members read it, which made every signed-in read of these tables fail (42501 on team_members).
  let superAdmin: Player;
  let moderator: Player;

  beforeAll(async () => {
    [superAdmin, moderator] = await Promise.all([createPlayer(), createPlayer()]);
    await admin.from("profiles").update({ is_public: true }).eq("id", superAdmin.id);
    await addTeamMember(superAdmin.id, "super_admin");
    await addTeamMember(moderator.id, "moderator");
    await grantCard(superAdmin.id, cardId);
    const { error } = await admin
      .from("profile_showcase_slots")
      .upsert({ profile_id: superAdmin.id, slot: 1, card_id: cardId });
    if (error) throw error;
  });

  const hidden = [
    ["profiles", "id"],
    ["user_cards", "user_id"],
    ["profile_showcase_slots", "profile_id"],
  ] as const;

  it("is hidden, with its cards and showcase, from visitors, players and team members", async () => {
    for (const [table, column] of hidden) {
      for (const client of [visitor, other.client, moderator.client]) {
        expect(await visibleCount(client, table, column, superAdmin.id)).toBe(0);
      }
    }
  });

  it("is still read by its owner", async () => {
    for (const [table, column] of hidden) {
      const total = await visibleCount(admin, table, column, superAdmin.id);
      expect(total).toBeGreaterThan(0);
      expect(await visibleCount(superAdmin.client, table, column, superAdmin.id)).toBe(total);
    }
  });

  it("does not stop a team member from reading their own profile and public ones", async () => {
    expect(await visibleCount(moderator.client, "profiles", "id", moderator.id)).toBe(1);
    expect(await visibleCount(moderator.client, "profiles", "id", publicPlayer.id)).toBe(1);
    const read = await moderator.client
      .from("user_cards")
      .select("card_id")
      .eq("user_id", publicPlayer.id);
    expect(read.error).toBeNull();
  });
});

describe("referral_codes", () => {
  it("shows the Code de parrainage of a public-profile holder to the holder only, and keeps it out of the public profile row", async () => {
    const code = await referralCodeOf(publicPlayer.id);
    expect(code).toBeTruthy();

    const own = await publicPlayer.client
      .from("referral_codes")
      .select("*")
      .eq("user_id", publicPlayer.id);
    expect(own.error).toBeNull();
    expect(own.data).toHaveLength(1);
    expect(own.data![0].code).toBe(code);

    const asOther = await other.client
      .from("referral_codes")
      .select("*")
      .eq("user_id", publicPlayer.id);
    expect(asOther.error).toBeNull();
    expect(asOther.data).toHaveLength(0);

    const asVisitor = await visitor
      .from("referral_codes")
      .select("*")
      .eq("user_id", publicPlayer.id);
    expect(asVisitor.error?.code).toBe("42501");

    for (const client of [visitor, other.client]) {
      const { data, error } = await client.from("profiles").select("*").eq("id", publicPlayer.id);
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
      expect(Object.values(data![0])).not.toContain(code);
    }
  });

  it("cannot be added, changed or deleted through the API, even by the holder", async () => {
    const code = await referralCodeOf(publicPlayer.id);
    const before = await snapshot("referral_codes", "user_id", publicPlayer.id);

    for (const client of [publicPlayer.client, other.client, visitor]) {
      const inserted = await client
        .from("referral_codes")
        .insert({ user_id: publicPlayer.id, code: "AAAAAAAA" });
      expect(inserted.error?.code).toBe("42501");
    }
    const updated = await publicPlayer.client
      .from("referral_codes")
      .update({ code: "BBBBBBBB" })
      .eq("user_id", publicPlayer.id);
    expect(updated.error?.code).toBe("42501");
    const deleted = await publicPlayer.client
      .from("referral_codes")
      .delete()
      .eq("user_id", publicPlayer.id);
    expect(deleted.error?.code).toBe("42501");

    expect(await snapshot("referral_codes", "user_id", publicPlayer.id)).toBe(before);
    expect(await referralCodeOf(publicPlayer.id)).toBe(code);
  });
});

describe("salon_messages", () => {
  const body = `matrice ${randomUUID()}`;

  beforeAll(async () => {
    // The owner has a private profile: the thread must still show who wrote.
    const { error } = await owner.client.rpc("send_salon_message", {
      p_body: body,
      p_locale: "fr",
    });
    if (error) throw error;
  });

  it("shows a message with its author_id to a visitor, another player and its author, even for a private profile", async () => {
    for (const client of [visitor, other.client, owner.client]) {
      const { data, error } = await client
        .from("salon_messages")
        .select("author_id, body")
        .eq("body", body);
      expect(error).toBeNull();
      expect(data).toEqual([{ author_id: owner.id, body }]);
    }
  });

  it("cannot be inserted directly by a visitor, another player or the author, with 42501", async () => {
    for (const [client, authorId] of [
      [visitor, owner.id],
      [other.client, other.id],
      [owner.client, owner.id],
    ] as const) {
      const { error } = await client.from("salon_messages").insert({
        kind: "text",
        salon_locale: "fr",
        author_id: authorId,
        author_display_name: "Faux",
        body: "direct",
      });
      expect(error?.code).toBe("42501");
    }
  });

  it("cannot be updated nor deleted by a visitor, another player or the author", async () => {
    const before = await snapshot("salon_messages", "author_id", owner.id);

    for (const client of [visitor, other.client, owner.client]) {
      await client.from("salon_messages").update({ body: "modifié" }).eq("author_id", owner.id);
      await client.from("salon_messages").delete().eq("author_id", owner.id);
    }

    expect(await snapshot("salon_messages", "author_id", owner.id)).toBe(before);
  });
});

describe("user_cards of a public profile", () => {
  beforeAll(async () => {
    await grantCard(publicPlayer.id, cardId);
  });

  it("are readable by visitors and other players", async () => {
    const total = await visibleCount(admin, "user_cards", "user_id", publicPlayer.id);
    expect(total).toBeGreaterThan(0);

    expect(await visibleCount(visitor, "user_cards", "user_id", publicPlayer.id)).toBe(total);
    expect(await visibleCount(other.client, "user_cards", "user_id", publicPlayer.id)).toBe(total);
    expect(await visibleCount(publicPlayer.client, "user_cards", "user_id", publicPlayer.id)).toBe(
      total,
    );
  });

  it("still cannot be written through the API", async () => {
    const before = await snapshot("user_cards", "user_id", publicPlayer.id);

    for (const client of [publicPlayer.client, other.client, visitor]) {
      const inserted = await client
        .from("user_cards")
        .insert({ user_id: publicPlayer.id, card_id: cardId, quantity: 99 });
      expect(inserted.error?.code).toBe("42501");
      await client.from("user_cards").update({ quantity: 99 }).eq("user_id", publicPlayer.id);
      await client.from("user_cards").delete().eq("user_id", publicPlayer.id);
    }

    expect(await snapshot("user_cards", "user_id", publicPlayer.id)).toBe(before);
  });
});

describe("profile_showcase_slots", () => {
  beforeAll(async () => {
    await grantCard(publicPlayer.id, cardId);
    const { error } = await admin.from("profile_showcase_slots").upsert({
      profile_id: publicPlayer.id,
      slot: 1,
      card_id: cardId,
    });
    if (error) throw error;

    const privateSlot = await admin.from("profile_showcase_slots").upsert({
      profile_id: owner.id,
      slot: 1,
      card_id: cardId,
    });
    if (privateSlot.error) throw privateSlot.error;
  });

  it("shows a public player's slots to everyone", async () => {
    expect(
      await visibleCount(
        publicPlayer.client,
        "profile_showcase_slots",
        "profile_id",
        publicPlayer.id,
      ),
    ).toBe(1);
    expect(
      await visibleCount(other.client, "profile_showcase_slots", "profile_id", publicPlayer.id),
    ).toBe(1);
    expect(
      await visibleCount(visitor, "profile_showcase_slots", "profile_id", publicPlayer.id),
    ).toBe(1);
  });

  it("shows a private player's slots to their owner only", async () => {
    expect(await visibleCount(owner.client, "profile_showcase_slots", "profile_id", owner.id)).toBe(
      1,
    );
    expect(await visibleCount(other.client, "profile_showcase_slots", "profile_id", owner.id)).toBe(
      0,
    );
    expect(await visibleCount(visitor, "profile_showcase_slots", "profile_id", owner.id)).toBe(0);
  });

  it("lets the owner write their own slots, not anyone else's", async () => {
    const own = await owner.client.from("profile_showcase_slots").upsert({
      profile_id: owner.id,
      slot: 2,
      card_id: null,
    });
    expect(own.error).toBeNull();

    const intoOther = await owner.client.from("profile_showcase_slots").upsert({
      profile_id: publicPlayer.id,
      slot: 2,
      card_id: null,
    });
    expect(intoOther.error).not.toBeNull();

    const fromVisitor = await visitor.from("profile_showcase_slots").upsert({
      profile_id: owner.id,
      slot: 3,
      card_id: null,
    });
    expect(fromVisitor.error).not.toBeNull();
  });
});

describe("farm_paliers and player_palier_tags", () => {
  it("cannot be read or written by players or visitors", async () => {
    for (const client of [owner.client, visitor]) {
      const paliers = await client.from("farm_paliers").select("id");
      expect(paliers.error?.code).toBe("42501");
      const tags = await client.from("player_palier_tags").select("user_id");
      expect(tags.error?.code).toBe("42501");
    }
  });
});

describe("contest_entries (e-mails of the launch contest)", () => {
  const email = `test-${randomUUID()}@example.test`;

  beforeAll(async () => {
    const { error } = await admin.from("contest_entries").insert({ contest_key: "test", email });
    if (error) throw error;
  });

  afterAll(async () => {
    await admin.from("contest_entries").delete().eq("email", email);
  });

  it("cannot be read or written by players or visitors", async () => {
    for (const client of [owner.client, visitor]) {
      const read = await client.from("contest_entries").select("email").eq("email", email);
      expect(read.error?.code).toBe("42501");
      const write = await client
        .from("contest_entries")
        .insert({ contest_key: "test", email: `hack-${randomUUID()}@example.test` });
      expect(write.error?.code).toBe("42501");
    }
  });

  it("refuses a second entry of the same contest with the same ip hash", async () => {
    const hash = "ab".repeat(32);
    const first = `ip-a-${randomUUID()}@example.test`;
    const second = `ip-b-${randomUUID()}@example.test`;
    try {
      const inserted = await admin.from("contest_entries").insert({
        contest_key: "test-ip",
        email: first,
        ip_hash: hash,
      });
      expect(inserted.error).toBeNull();

      const duplicate = await admin.from("contest_entries").insert({
        contest_key: "test-ip",
        email: second,
        ip_hash: hash,
      });
      expect(duplicate.error?.code).toBe("23505");

      const again = await admin.from("contest_entries").insert({
        contest_key: "test-ip",
        email: `ip-c-${randomUUID()}@example.test`,
        ip_hash: null,
      });
      const twice = await admin.from("contest_entries").insert({
        contest_key: "test-ip",
        email: `ip-d-${randomUUID()}@example.test`,
        ip_hash: null,
      });
      expect(again.error).toBeNull();
      expect(twice.error).toBeNull();

      const malformed = await admin.from("contest_entries").insert({
        contest_key: "test-ip",
        email: `ip-e-${randomUUID()}@example.test`,
        ip_hash: "not-a-hash",
      });
      expect(malformed.error).not.toBeNull();
    } finally {
      await admin.from("contest_entries").delete().eq("contest_key", "test-ip");
    }
  });
});

describe("contest_draws (winner of a contest)", () => {
  const email = `draw-${randomUUID()}@example.test`;
  let entryId = "";

  beforeAll(async () => {
    const inserted = await admin
      .from("contest_entries")
      .insert({ contest_key: "test-draw", email })
      .select("id")
      .single();
    if (inserted.error || !inserted.data) throw inserted.error ?? new Error("entry missing");
    entryId = inserted.data.id;
    const draw = await admin.from("contest_draws").insert({
      contest_key: "test-draw",
      entry_id: entryId,
    });
    if (draw.error) throw draw.error;
  });

  afterAll(async () => {
    await admin.from("contest_draws").delete().eq("contest_key", "test-draw");
    await admin.from("contest_entries").delete().eq("email", email);
  });

  it("cannot be read or written by players or visitors", async () => {
    for (const client of [owner.client, visitor]) {
      const read = await client
        .from("contest_draws")
        .select("contest_key")
        .eq("contest_key", "test-draw");
      expect(read.error?.code).toBe("42501");
      const write = await client.from("contest_draws").insert({
        contest_key: "test-draw-hack",
        entry_id: entryId,
      });
      expect(write.error?.code).toBe("42501");
    }
  });
});

describe("storage", () => {
  // Smallest valid PNG (1×1 transparent pixel).
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64",
  );
  const upload = { contentType: "image/png", upsert: true };
  const uploaded: { bucket: string; path: string }[] = [];

  async function exists(bucket: string, path: string): Promise<boolean> {
    const { data } = await admin.storage.from(bucket).download(path);
    return data !== null;
  }

  afterAll(async () => {
    for (const { bucket, path } of uploaded) {
      await admin.storage.from(bucket).remove([path]);
    }
  });

  describe("card-art (card images)", () => {
    const path = `test/${randomUUID()}.png`;

    beforeAll(async () => {
      const { error } = await admin.storage.from("card-art").upload(path, png, upload);
      if (error) throw error;
      uploaded.push({ bucket: "card-art", path });
    });

    it("is readable by everyone", async () => {
      expect((await visitor.storage.from("card-art").download(path)).error).toBeNull();
    });

    it("cannot be uploaded to, overwritten or deleted by players or visitors", async () => {
      for (const client of [owner.client, visitor]) {
        const newPath = `test/${randomUUID()}.png`;
        const added = await client.storage.from("card-art").upload(newPath, png, upload);
        if (!added.error) uploaded.push({ bucket: "card-art", path: newPath });
        expect(added.error).not.toBeNull();

        const overwritten = await client.storage.from("card-art").upload(path, png, upload);
        expect(overwritten.error).not.toBeNull();

        await client.storage.from("card-art").remove([path]);
      }
      expect(await exists("card-art", path)).toBe(true);
    });
  });

  describe("profile-banners", () => {
    it("lets a player upload in their own folder, readable by everyone", async () => {
      const path = `${owner.id}/banner-test.png`;

      const { error } = await owner.client.storage
        .from("profile-banners")
        .upload(path, png, upload);
      uploaded.push({ bucket: "profile-banners", path });

      expect(error).toBeNull();
      expect((await visitor.storage.from("profile-banners").download(path)).error).toBeNull();
    });

    it("refuses uploads in another player's folder, and from visitors", async () => {
      const intoOther = `${other.id}/banner-test.png`;
      const fromOwner = await owner.client.storage
        .from("profile-banners")
        .upload(intoOther, png, upload);
      if (!fromOwner.error) uploaded.push({ bucket: "profile-banners", path: intoOther });

      const fromVisitor = await visitor.storage
        .from("profile-banners")
        .upload(`${owner.id}/visitor.png`, png, upload);
      if (!fromVisitor.error)
        uploaded.push({ bucket: "profile-banners", path: `${owner.id}/visitor.png` });

      expect(fromOwner.error).not.toBeNull();
      expect(fromVisitor.error).not.toBeNull();
    });

    it("does not let another player or a visitor delete someone's banner", async () => {
      const path = `${owner.id}/keep-test.png`;
      const { error } = await owner.client.storage
        .from("profile-banners")
        .upload(path, png, upload);
      if (error) throw error;
      uploaded.push({ bucket: "profile-banners", path });

      await other.client.storage.from("profile-banners").remove([path]);
      await visitor.storage.from("profile-banners").remove([path]);

      expect(await exists("profile-banners", path)).toBe(true);
    });
  });
});
