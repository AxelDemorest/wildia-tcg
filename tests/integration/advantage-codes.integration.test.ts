/**
 * Code avantage: the super administrateur's code grants Pièces or Cartes, once in total or once
 * per player, from the profile (the RPC) or at sign-up (the new-user trigger). The API roles
 * cannot read the tables nor call the functions.
 */
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { signUpLikeTheApp } from "./app-sign-up";
import {
  admin,
  cleanup,
  createCard,
  createPlayer,
  ledgerOf,
  trackUser,
  uniqueName,
  visitor,
} from "./supabase";

const codeIds: string[] = [];

afterAll(async () => {
  if (codeIds.length > 0) {
    const { error } = await admin.from("advantage_codes").delete().in("id", codeIds);
    if (error) console.warn(`codes avantage non supprimés : ${error.message}`);
  }
  await cleanup();
});

function freshCode(): string {
  return `A${randomUUID().replaceAll("-", "").slice(0, 12)}`.toUpperCase();
}

async function createCode(input: {
  usage: "single" | "per_player";
  coins?: number;
  cards?: { card_id: string; quantity: number }[];
}): Promise<string> {
  const code = freshCode();
  const { data, error } = await admin.rpc("admin_create_advantage_code", {
    p_code: code,
    p_usage: input.usage,
    p_reward_kind: input.cards ? "cards" : "coins",
    p_coin_amount: input.cards ? null : (input.coins ?? 500),
    p_cards: input.cards ?? [],
    p_author_id: null,
  });
  if (error) throw error;
  codeIds.push(data as string);
  return code;
}

async function redeem(userId: string, code: string) {
  const { data, error } = await admin.rpc("redeem_advantage_code", {
    p_user_id: userId,
    p_code: code,
  });
  if (error) throw error;
  return data as { status: string; coins: number | null; cards: number | null };
}

async function quantityOf(userId: string, cardId: string): Promise<number> {
  const { data, error } = await admin
    .from("user_cards")
    .select("quantity")
    .eq("user_id", userId)
    .eq("card_id", cardId)
    .maybeSingle();
  if (error) throw error;
  return data?.quantity ?? 0;
}

describe("activating a Code avantage", () => {
  it("credits the coins of a per-player code once per account", async () => {
    const code = await createCode({ usage: "per_player", coins: 500 });
    const first = await createPlayer();
    const second = await createPlayer();

    expect(await redeem(first.id, `  ${code.toLowerCase()} `)).toMatchObject({
      status: "granted",
      coins: 500,
    });
    expect(await redeem(second.id, code)).toMatchObject({ status: "granted", coins: 500 });
    expect(await redeem(first.id, code)).toMatchObject({ status: "already_redeemed" });

    expect(await ledgerOf(first.id, "advantage_code")).toEqual([
      expect.objectContaining({ amount: 500, type: "advantage_code", metadata: {} }),
    ]);
    expect(await ledgerOf(second.id, "advantage_code")).toHaveLength(1);
  });

  it("grants every card of the code", async () => {
    const lynx = await createCard("rare");
    const wolf = await createCard("common");
    const code = await createCode({
      usage: "per_player",
      cards: [
        { card_id: lynx, quantity: 1 },
        { card_id: wolf, quantity: 3 },
      ],
    });
    const player = await createPlayer();

    expect(await redeem(player.id, code)).toMatchObject({ status: "granted", cards: 4 });
    expect(await quantityOf(player.id, lynx)).toBe(1);
    expect(await quantityOf(player.id, wolf)).toBe(3);
    expect(await ledgerOf(player.id, "advantage_code")).toEqual([]);
  });

  it("lets a single-use code be activated only once, even after that account is deleted", async () => {
    const code = await createCode({ usage: "single", coins: 40 });
    const first = await createPlayer();
    expect((await redeem(first.id, code)).status).toBe("granted");

    const { error } = await admin.auth.admin.deleteUser(first.id);
    expect(error).toBeNull();

    const second = await createPlayer();
    expect((await redeem(second.id, code)).status).toBe("exhausted");
    expect(await ledgerOf(second.id, "advantage_code")).toEqual([]);
  });

  it("refuses an inactive code and an unknown one without writing", async () => {
    const code = await createCode({ usage: "per_player", coins: 10 });
    const player = await createPlayer();
    const { error } = await admin.rpc("admin_set_advantage_code_active", {
      p_id: codeIds.at(-1),
      p_active: false,
    });
    expect(error).toBeNull();

    expect((await redeem(player.id, code)).status).toBe("inactive");
    expect((await redeem(player.id, "ZZZZZZ")).status).toBe("unknown");
    expect(await ledgerOf(player.id, "advantage_code")).toEqual([]);
  });

  it("grants the code carried in the sign-up metadata", async () => {
    const code = await createCode({ usage: "per_player", coins: 80 });
    const result = await signUpLikeTheApp({
      locale: "fr",
      email: `adv-${randomUUID()}@example.test`,
      password: "secret-pw1",
      displayName: uniqueName("Ada"),
      advantageCode: code.toLowerCase(),
    });

    expect(result).toMatchObject({ ok: true, state: "check_email" });
    if (!result.ok || result.state !== "check_email") return;
    expect(await ledgerOf(result.accountId, "advantage_code")).toEqual([
      expect.objectContaining({ amount: 80, type: "advantage_code" }),
    ]);
  });

  it("releases a single-use code when the unconfirmed account that took it is deleted", async () => {
    const code = await createCode({ usage: "single", coins: 15 });
    const email = `adv-${randomUUID()}@example.test`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: randomUUID(),
      email_confirm: false,
      user_metadata: { advantage_code: code },
    });
    if (error) throw error;
    trackUser(data.user.id);
    expect(await ledgerOf(data.user.id, "advantage_code")).toHaveLength(1);

    const deleted = await admin.auth.admin.deleteUser(data.user.id);
    expect(deleted.error).toBeNull();

    const next = await createPlayer();
    expect((await redeem(next.id, code)).status).toBe("granted");
  });
});

describe("who can reach a Code avantage", () => {
  it("refuses the tables and the functions to a visitor and to a player", async () => {
    const player = await createPlayer();

    for (const client of [visitor, player.client]) {
      const table = await client.from("advantage_codes").select("code");
      expect(table.error?.code).toBe("42501");
      const rpc = await client.rpc("redeem_advantage_code", {
        p_user_id: player.id,
        p_code: "LANCEMENT",
      });
      expect(rpc.error?.code).toBe("42501");
      const preview = await client.rpc("advantage_code_claimable", { p_code: "LANCEMENT" });
      expect(preview.error?.code).toBe("42501");
    }
  });
});
