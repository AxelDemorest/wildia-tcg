/**
 * Saving a player's showcase (CYR-136): six slots in one request, a card only once, all or nothing.
 * Runs against the local Supabase: npm run test:integration (see docs/testing.md).
 */
import { afterAll, describe, expect, it } from "vitest";
import { saveShowcaseSlots, type ShowcaseSlotSelection as Slots } from "@/lib/profiles/showcase";
import {
  cleanup,
  createCard,
  createPlayer,
  grantCard,
  showcaseSlotsOf,
  type Player,
} from "./supabase";

afterAll(cleanup);

const rows = (slots: Slots) => slots.map((card_id, index) => ({ slot: index + 1, card_id }));
const table = (player: Player) => player.client.from("profile_showcase_slots");

async function playerWithCards() {
  const player = await createPlayer();
  const [a, b] = await Promise.all([createCard("common"), createCard("common")]);
  await grantCard(player.id, a);
  await grantCard(player.id, b);
  return { player, a, b };
}

// Fills the slots one by one (what the app did before CYR-136), without the code under test.
async function seed(player: Player, slots: Slots) {
  for (const [index, card_id] of slots.entries()) {
    const { error } = await table(player).upsert({
      profile_id: player.id,
      slot: index + 1,
      card_id,
    });
    if (error) throw error;
  }
}

describe("saveShowcaseSlots", () => {
  it.each([
    {
      name: "moves a card to a lower slot",
      saved: (a: string, b: string): Slots => [a, null, b, null, null, null],
      submitted: (a: string, b: string): Slots => [null, b, a, null, null, null],
    },
    {
      name: "swaps two cards",
      saved: (a: string, b: string): Slots => [a, b, null, null, null, null],
      submitted: (a: string, b: string): Slots => [b, a, null, null, null, null],
    },
  ])("$name and reads the six rows back, nulls included", async ({ saved, submitted }) => {
    const { player, a, b } = await playerWithCards();

    await seed(player, saved(a, b));
    await saveShowcaseSlots(player.id, submitted(a, b), table(player));

    expect(await showcaseSlotsOf(player.id)).toEqual(rows(submitted(a, b)));
  });

  it("rejects with showcase_failed and changes no slot when one row is refused", async () => {
    const { player, a, b } = await playerWithCards();
    const notOwned = await createCard("common");
    const before: Slots = [a, b, null, null, null, null];
    await seed(player, before);

    const failure = await saveShowcaseSlots(
      player.id,
      [null, a, notOwned, null, null, null],
      table(player),
    ).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toBe("showcase_failed");

    expect(await showcaseSlotsOf(player.id)).toEqual(rows(before));
  });
});

describe("the showcase in the database", () => {
  it("refuses the same card in two slots with 23505", async () => {
    const { player, a, b } = await playerWithCards();
    const before: Slots = [a, b, null, null, null, null];
    await seed(player, before);

    const { error } = await table(player).upsert({ profile_id: player.id, slot: 3, card_id: a });

    expect(error?.code).toBe("23505");
    expect(await showcaseSlotsOf(player.id)).toEqual(rows(before));
  });
});
