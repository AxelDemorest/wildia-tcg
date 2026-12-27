/**
 * Card reports (CYR-68, CYR-71): a player can insert their own row and nothing else.
 * Another player, and the author, cannot read the detail. Status and the internal note
 * move only with the service role. Skipped by `npm test`; run with the local stack:
 * npm run test:integration
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  admin,
  cleanup,
  createCatalogCard,
  createPlayer,
  sql,
  uniqueName,
  visitor,
  type Player,
} from "./supabase";

let playerA: Player;
let playerB: Player;
let cardId: string;
let cardName: string;
let playerName: string;

beforeAll(async () => {
  [playerA, playerB] = await Promise.all([createPlayer(), createPlayer()]);
  cardName = uniqueName("Lynx");
  playerName = uniqueName("Signaleur");
  cardId = await createCatalogCard("common", cardName);
  const profile = await admin
    .from("profiles")
    .update({ display_name: playerName })
    .eq("id", playerA.id);
  if (profile.error) throw profile.error;
});

afterAll(cleanup);

function openReport(overrides: Record<string, unknown> = {}) {
  return {
    user_id: playerA.id,
    card_id: cardId,
    reasons: ["image_framing"],
    comment: "Le museau est coupé",
    locale: "fr",
    ...overrides,
  };
}

async function clearReports() {
  const { error } = await admin.from("card_reports").delete().eq("card_id", cardId);
  if (error) throw error;
}

describe("card report isolation", () => {
  it("lets the author insert an open report and lets nobody read it through the API", async () => {
    await clearReports();
    const plain = await playerA.client.from("card_reports").insert(openReport());
    expect(plain.error).toBeNull();

    for (const client of [playerA.client, playerB.client, visitor]) {
      const read = await client.from("card_reports").select("*").eq("card_id", cardId);
      expect(read.error?.code).toBe("42501");
      expect(read.data).toBeNull();
    }
  });

  it("refuses a player update of the status or the internal note, on their row or someone else's", async () => {
    await clearReports();
    const inserted = await playerA.client.from("card_reports").insert(openReport());
    expect(inserted.error).toBeNull();
    const before = await admin
      .from("card_reports")
      .select("status, internal_note")
      .eq("card_id", cardId);
    if (before.error) throw before.error;

    for (const client of [playerA.client, playerB.client]) {
      const updated = await client
        .from("card_reports")
        .update({ status: "rejected", internal_note: "fuite" })
        .eq("card_id", cardId);
      expect(updated.error?.code).toBe("42501");
      const removed = await client.from("card_reports").delete().eq("card_id", cardId);
      expect(removed.error?.code).toBe("42501");
    }

    const after = await admin
      .from("card_reports")
      .select("status, internal_note")
      .eq("card_id", cardId);
    if (after.error) throw after.error;
    expect(after.data).toEqual(before.data);
  });

  it("refuses an insert for another player, a closed status, or an internal note", async () => {
    await clearReports();

    const asOther = await playerB.client.from("card_reports").insert(openReport());
    expect(asOther.error?.code).toBe("42501");

    const closed = await playerA.client
      .from("card_reports")
      .insert(openReport({ status: "resolved" }));
    expect(closed.error?.code).toBe("42501");

    const noted = await playerA.client
      .from("card_reports")
      .insert(openReport({ internal_note: "note" }));
    expect(noted.error?.code).toBe("42501");

    const anon = await visitor.from("card_reports").insert(openReport());
    expect(anon.error?.code).toBe("42501");
  });

  it("refuses a second open report, an empty « other », and an unknown card", async () => {
    await clearReports();
    const first = await playerA.client.from("card_reports").insert(openReport());
    expect(first.error).toBeNull();

    const second = await playerA.client
      .from("card_reports")
      .insert(openReport({ comment: "encore" }));
    expect(second.error?.code).toBe("23505");

    const missingCard = await playerA.client
      .from("card_reports")
      .insert(
        openReport({ card_id: "33333333-3333-4333-8333-333333333333", reasons: ["image_framing"] }),
      );
    expect(missingCard.error?.code).toBe("23503");

    const missingComment = await playerB.client
      .from("card_reports")
      .insert(openReport({ user_id: playerB.id, reasons: ["other"], comment: "   " }));
    expect(missingComment.error?.code).toBe("23514");

    const duplicate = await playerB.client
      .from("card_reports")
      .insert(openReport({ user_id: playerB.id, reasons: ["image_framing", "image_framing"] }));
    expect(duplicate.error?.code).toBe("23514");
  });
});

describe("card report queue for the team", () => {
  it("lists an open report with the card, the player, the reasons, the comment and the locale", async () => {
    await clearReports();
    const inserted = await playerA.client.from("card_reports").insert(
      openReport({
        reasons: ["wrong_animal", "false_description"],
        comment: "Ce n'est pas un lynx",
        locale: "en",
      }),
    );
    expect(inserted.error).toBeNull();

    const queue = await admin
      .from("card_reports_open_queue")
      .select("*")
      .eq("card_id", cardId)
      .single();
    if (queue.error) throw queue.error;

    expect(queue.data.card_id).toBe(cardId);
    expect(queue.data.card_name).toBe(cardName);
    expect(queue.data.user_id).toBe(playerA.id);
    expect(queue.data.player_name).toBe(playerName);
    expect(queue.data.reasons).toEqual(["wrong_animal", "false_description"]);
    expect(queue.data.comment).toBe("Ce n'est pas un lynx");
    expect(queue.data.locale).toBe("en");
    expect(queue.data.created_at).toEqual(expect.any(String));
    expect(Object.keys(queue.data).sort()).toEqual(
      [
        "card_id",
        "card_name",
        "card_slug",
        "comment",
        "created_at",
        "id",
        "locale",
        "player_name",
        "reasons",
        "user_id",
      ].sort(),
    );

    for (const client of [playerA.client, playerB.client, visitor]) {
      const hidden = await client.from("card_reports_open_queue").select("*").eq("card_id", cardId);
      expect(hidden.error?.code).toBe("42501");
    }
  });

  it("closes a report as resolved with an internal note the player cannot read, then accepts a new one", async () => {
    await clearReports();
    const inserted = await playerA.client.from("card_reports").insert(openReport());
    expect(inserted.error).toBeNull();
    const openRow = await admin
      .from("card_reports")
      .select("id, updated_at")
      .eq("card_id", cardId)
      .single();
    if (openRow.error) throw openRow.error;

    const closed = await admin
      .from("card_reports")
      .update({ status: "resolved", internal_note: "Illustration recadrée" })
      .eq("id", openRow.data.id)
      .select("status, internal_note, updated_at")
      .single();
    if (closed.error) throw closed.error;

    expect(closed.data.status).toBe("resolved");
    expect(closed.data.internal_note).toBe("Illustration recadrée");
    expect(closed.data.updated_at).not.toBe(openRow.data.updated_at);

    const queue = await admin.from("card_reports_open_queue").select("id").eq("card_id", cardId);
    if (queue.error) throw queue.error;
    expect(queue.data).toEqual([]);

    const playerRead = await playerA.client
      .from("card_reports")
      .select("internal_note")
      .eq("card_id", cardId);
    expect(playerRead.error?.code).toBe("42501");

    const again = await playerA.client
      .from("card_reports")
      .insert(openReport({ comment: "C'est revenu" }));
    expect(again.error).toBeNull();
  });
});

describe("has_open_card_report (CYR-143)", () => {
  async function hasOpenReport(client: Player["client"], card: string) {
    return client.rpc("has_open_card_report", { p_card_id: card });
  }

  it("tells a player only whether they themselves have an open report on the card", async () => {
    await clearReports();
    const otherCardId = await createCatalogCard("common", uniqueName("Autre carte"));
    const inserted = await playerA.client.from("card_reports").insert(openReport());
    expect(inserted.error).toBeNull();

    const author = await hasOpenReport(playerA.client, cardId);
    const elsewhere = await hasOpenReport(playerA.client, otherCardId);
    const other = await hasOpenReport(playerB.client, cardId);

    expect(author).toMatchObject({ data: true, error: null });
    expect(elsewhere).toMatchObject({ data: false, error: null });
    expect(other).toMatchObject({ data: false, error: null });
  });

  it("turns false for the author once the team has resolved the report", async () => {
    await clearReports();
    const inserted = await playerA.client.from("card_reports").insert(openReport());
    expect(inserted.error).toBeNull();
    expect((await hasOpenReport(playerA.client, cardId)).data).toBe(true);

    const closed = await admin
      .from("card_reports")
      .update({ status: "resolved", internal_note: "ok" })
      .eq("card_id", cardId);
    expect(closed.error).toBeNull();

    expect(await hasOpenReport(playerA.client, cardId)).toMatchObject({ data: false, error: null });
  });

  it("has a fixed search_path", () => {
    const [row] = sql<{ proconfig: string[] | null }>(
      `select proconfig from pg_proc
       where pronamespace = 'public'::regnamespace and proname = 'has_open_card_report'`,
    );

    expect(row?.proconfig).toContain('search_path=""');
  });
});
