/**
 * The Parrainage rewards (CYR-125): the Filleul's first successful Ouverture pays 150 coins to
 * the Filleul and 100 to the Parrain (ledger type referral_reward, reference_id = the Parrainage),
 * once per Parrainage; a refused opening pays nothing; a deleted Parrain does not block the
 * Filleul's reward. get_referral_summary tells each caller their own counters and status.
 * Runs against the local Supabase: npm run test:integration (see docs/testing.md).
 */
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { parseOpenBoosterResult } from "@/lib/boosters/open-result";
import { parseBoosterShopOffer } from "@/lib/boosters/shop";
import {
  admin,
  balanceOf,
  cleanup,
  createBooster,
  createCard,
  createPlayer,
  ledgerOf,
  setPlayerBalance,
  SIGNUP_BONUS_COINS,
  referralCodeOf,
  setShopSlot,
  waitForShopWindowMargin,
  type Player,
} from "./supabase";

afterAll(cleanup);

// A window change between two calls of a test would make the opening refuse as window_closed.
beforeEach(() => waitForShopWindowMargin(30), 45_000);

/** A Filleul created with the Parrain's Code de parrainage in the sign-up metadata. */
async function createReferee(referrer: Player, balance = 1000): Promise<Player> {
  const code = await referralCodeOf(referrer.id);
  if (!code) throw new Error("no Code de parrainage");
  const referee = await createPlayer({ referral_code: code });
  await setPlayerBalance(referee.id, balance);
  return referee;
}

async function readWindow(player: Player): Promise<number> {
  const { data, error } = await player.client.rpc("get_booster_shop_offer");
  if (error) throw error;
  return parseBoosterShopOffer(data).windowIndex;
}

/** Sets the slot of the player's current offre to the booster, then opens it. */
async function openSlot(player: Player, boosterId: string, slotIndex = 0) {
  const windowIndex = await readWindow(player);
  await setShopSlot(player.id, windowIndex, slotIndex, boosterId);
  return player.client.rpc("open_booster_shop_slot", {
    p_window_index: windowIndex,
    p_slot_index: slotIndex,
  });
}

async function cheapBooster(cost = 100): Promise<string> {
  await createCard("rare");
  return createBooster({ rare: 1 }, cost, true, 5, 0);
}

async function summaryOf(player: Player) {
  const { data, error } = await player.client.rpc("get_referral_summary");
  if (error) throw error;
  return data;
}

describe("the first opening of a Filleul", () => {
  // Would catch: no payment, a payment to one side only, a payment before the debit, or a journal
  // row that leaks the other account's id.
  it("pays 150 to the Filleul and 100 to the Parrain, each row free of the other account's id", async () => {
    const referrer = await createPlayer();
    const referee = await createReferee(referrer);
    const boosterId = await cheapBooster(100);

    const { data, error } = await openSlot(referee, boosterId);

    expect(error).toBeNull();
    expect(parseOpenBoosterResult(data).balance).toBe(1050);
    expect(await balanceOf(referee.id)).toBe(1050);
    expect(await balanceOf(referrer.id)).toBe(SIGNUP_BONUS_COINS + 100);

    const refereeRewards = await ledgerOf(referee.id, "referral_reward");
    expect(refereeRewards).toHaveLength(1);
    expect(refereeRewards[0].amount).toBe(150);
    const purchases = await ledgerOf(referee.id, "booster_purchase");
    expect(purchases.map((row) => row.amount)).toEqual([-100]);

    const referrerJournal = await ledgerOf(referrer.id, "referral_reward");
    expect(referrerJournal).toHaveLength(1);
    expect(referrerJournal[0]).toMatchObject({ type: "referral_reward", amount: 100 });

    // Read with each owner's own client: nothing of the other account.
    for (const [owner, other] of [
      [referee, referrer],
      [referrer, referee],
    ] as const) {
      const { data: rows, error: readError } = await owner.client
        .from("currency_ledger")
        .select("*")
        .eq("type", "referral_reward");
      expect(readError).toBeNull();
      expect(rows).toHaveLength(1);
      expect(JSON.stringify(rows)).not.toContain(other.id);
      expect(rows![0].metadata).toEqual({});
    }
  });

  // Would catch: a reward paid at every opening, or a once-only flag that is not kept.
  it("pays nothing more at a second opening: one reward row per account, a second purchase only", async () => {
    const referrer = await createPlayer();
    const referee = await createReferee(referrer);
    const boosterId = await cheapBooster(100);
    expect((await openSlot(referee, boosterId, 0)).error).toBeNull();
    const refereeAfterFirst = await ledgerOf(referee.id, "referral_reward");
    const referrerAfterFirst = await ledgerOf(referrer.id, "referral_reward");

    const second = await openSlot(referee, boosterId, 1);

    expect(second.error).toBeNull();
    expect(await ledgerOf(referee.id, "booster_purchase")).toHaveLength(2);
    expect(await ledgerOf(referee.id, "referral_reward")).toEqual(refereeAfterFirst);
    expect(await ledgerOf(referrer.id, "referral_reward")).toEqual(referrerAfterFirst);
  });

  // Would catch: a Parrain paid once whatever the number of Filleuls.
  it("pays the Parrain again for a second Filleul's first opening", async () => {
    const referrer = await createPlayer();
    const first = await createReferee(referrer);
    const second = await createReferee(referrer);
    const boosterId = await cheapBooster(100);

    expect((await openSlot(first, boosterId)).error).toBeNull();
    const afterFirst = (await ledgerOf(referrer.id, "referral_reward")).map((row) => row.amount);
    expect((await openSlot(second, boosterId)).error).toBeNull();

    const afterSecond = (await ledgerOf(referrer.id, "referral_reward")).map((row) => row.amount);
    expect(afterSecond).toEqual([...afterFirst, ...afterFirst]);
  });

  // Would catch: an opening that fails, or a reward lost, because the Parrain is gone.
  it("still pays the Filleul 150 when the Parrain's account was deleted before", async () => {
    const referrer = await createPlayer();
    const referee = await createReferee(referrer);
    const boosterId = await cheapBooster(100);
    const deleted = await admin.rpc("delete_player_account", { p_user_id: referrer.id });
    expect(deleted.error).toBeNull();

    const { error } = await openSlot(referee, boosterId);

    expect(error).toBeNull();
    const rewards = await ledgerOf(referee.id, "referral_reward");
    expect(rewards.map((row) => row.amount)).toEqual([150]);
  });

  // Would catch: a refused opening that still marks the Parrainage as rewarded (it must stay pending).
  it("pays nothing to either account when the opening is refused as insufficient_balance", async () => {
    const referrer = await createPlayer();
    const referee = await createReferee(referrer, 100);
    const boosterId = await cheapBooster(200);

    const { error } = await openSlot(referee, boosterId);

    expect(error?.message).toContain("insufficient_balance");
    const { data: referral, error: referralError } = await admin
      .from("referrals")
      .select("rewarded_at")
      .eq("referee_id", referee.id)
      .single();
    expect(referralError).toBeNull();
    expect(referral?.rewarded_at).toBeNull();
    expect(await ledgerOf(referee.id, "referral_reward")).toEqual([]);
    expect(await ledgerOf(referrer.id, "referral_reward")).toEqual([]);
    expect(await balanceOf(referee.id)).toBe(100);
  });
});

describe("get_referral_summary", () => {
  // Would catch: counters or a status that mix up the two sides, or that show another account.
  it("tells each caller their own counters and their own status as Filleul", async () => {
    const referrer = await createPlayer();
    const opened = await createReferee(referrer);
    const waiting = await createReferee(referrer);
    const boosterId = await cheapBooster(100);
    expect((await openSlot(opened, boosterId)).error).toBeNull();

    expect(await summaryOf(referrer)).toEqual({ pending: 1, rewarded: 1, referee_status: null });
    expect(await summaryOf(opened)).toEqual({
      pending: 0,
      rewarded: 0,
      referee_status: "settled",
    });
    expect(await summaryOf(waiting)).toEqual({
      pending: 0,
      rewarded: 0,
      referee_status: "pending",
    });
  });

  // Would catch: believable zeros for a server call made by mistake with the service client,
  // which must surface as the loader's failed, like the sibling caller-scoped functions.
  it("refuses a call without a signed-in player, even with the service role", async () => {
    const { data, error } = await admin.rpc("get_referral_summary");

    expect(error?.message).toBe("not authenticated");
    expect(data).toBeNull();
  });
});
