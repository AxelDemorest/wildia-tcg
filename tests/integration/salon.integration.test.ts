/**
 * The salon, the public chat thread of the home page (CYR-108): the table salon_messages and the
 * function send_salon_message, through the public API. The limit of 10 messages a minute is
 * applied in SQL only, so a direct REST call cannot get around it.
 * Runs against the local Supabase: npm run test:integration (see docs/testing.md).
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseSalonEntry, SALON_ENTRY_COLUMNS } from "@/lib/chat/salon";
import { admin, cleanup, createCard, createPlayer, sql, visitor, type Player } from "./supabase";

afterAll(cleanup);

const AVATAR = "https://lh3.googleusercontent.com/a/salon-test";

function send(player: Player, body: string, locale = "fr") {
  return player.client.rpc("send_salon_message", { p_body: body, p_locale: locale });
}

/** Every row the author wrote, read without RLS. */
async function rowsOf(authorId: string) {
  const { data, error } = await admin.from("salon_messages").select("*").eq("author_id", authorId);
  if (error) throw error;
  return data;
}

async function expectSent(player: Player, body: string, locale = "fr") {
  const { error } = await send(player, body, locale);
  expect(error).toBeNull();
}

describe("send_salon_message, a message of a player", () => {
  let player: Player;

  beforeAll(async () => {
    player = await createPlayer({ display_name: "Joueur Salon" });
    const { error } = await admin
      .from("profiles")
      .update({ avatar_url: AVATAR })
      .eq("id", player.id);
    if (error) throw error;
  });

  it("is read back by a visitor with the trimmed body and the name and avatar of the profile", async () => {
    const { error } = await send(player, "  Salut  ");
    expect(error).toBeNull();

    const { data, error: readError } = await visitor
      .from("salon_messages")
      .select(SALON_ENTRY_COLUMNS)
      .eq("salon_locale", "fr")
      .eq("author_id", player.id);
    expect(readError).toBeNull();
    const entries = (data ?? []).map((row) => parseSalonEntry(row, "fr"));
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      authorId: player.id,
      kind: "text",
      body: "Salut",
      authorName: "Joueur Salon",
      authorAvatarUrl: AVATAR,
    });
  });

  it("keeps the name and the avatar of the day it was sent when the profile changes later", async () => {
    const author = await createPlayer({ display_name: "Nom d'origine" });
    await admin.from("profiles").update({ avatar_url: AVATAR }).eq("id", author.id);
    await expectSent(author, "figé");

    const change = await admin
      .from("profiles")
      .update({
        display_name: "Nouveau nom",
        avatar_url: "https://lh3.googleusercontent.com/a/autre",
      })
      .eq("id", author.id);
    expect(change.error).toBeNull();

    const rows = await rowsOf(author.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      author_display_name: "Nom d'origine",
      author_avatar_url: AVATAR,
    });
  });
});

describe("send_salon_message, one thread per locale", () => {
  it.each([
    ["fr", "en"],
    ["en", "fr"],
  ])("a message sent to %s is not in the %s thread", async (sent, other) => {
    const author = await createPlayer({ display_name: "Polyglotte" });
    await expectSent(author, `thread ${sent}`, sent);

    const inSent = await visitor
      .from("salon_messages")
      .select("id")
      .eq("salon_locale", sent)
      .eq("author_id", author.id);
    const inOther = await visitor
      .from("salon_messages")
      .select("id")
      .eq("salon_locale", other)
      .eq("author_id", author.id);

    expect(inSent.data).toHaveLength(1);
    expect(inOther.data).toEqual([]);
  });
});

describe("send_salon_message, who may call it", () => {
  it("refuses a visitor with 42501 and writes nothing", async () => {
    const before = await admin.from("salon_messages").select("id", { count: "exact", head: true });

    const { error } = await visitor.rpc("send_salon_message", {
      p_body: `visiteur ${randomUUID()}`,
      p_locale: "fr",
    });

    expect(error?.code).toBe("42501");
    const after = await admin.from("salon_messages").select("id", { count: "exact", head: true });
    expect(after.count).toBe(before.count);
  });

  it("refuses a call without a session (service role) with not authenticated and writes nothing", async () => {
    const body = `sans session ${randomUUID()}`;

    const { error } = await admin.rpc("send_salon_message", { p_body: body, p_locale: "fr" });

    expect(error?.message).toBe("not authenticated");
    const written = await admin.from("salon_messages").select("id").eq("body", body);
    expect(written.data).toEqual([]);
  });
});

describe("send_salon_message, what it refuses", () => {
  let player: Player;

  beforeAll(async () => {
    player = await createPlayer({ display_name: "Rigoureux" });
  });

  it.each([
    ["an empty body", "", "fr", "empty"],
    ["a body of blanks", "   ", "fr", "empty"],
    ["a body of blanks and line breaks", " \n\t ", "fr", "empty"],
    [
      "a body of Unicode blanks (no-break space, em space, ideographic space, BOM)",
      "\u00a0 \u2003\u3000\ufeff",
      "fr",
      "empty",
    ],
    ["a body of 501 characters", "a".repeat(501), "fr", "too_long"],
    ["a body of 501 emoji", "😀".repeat(501), "fr", "too_long"],
    ["an unknown locale", "Salut", "de", "invalid_locale"],
    ["a line break inside the body", "a\nb", "fr", "invalid_chars"],
    ["a tab inside the body", "a\tb", "fr", "invalid_chars"],
    ["a bell character inside the body", "a\u0007b", "fr", "invalid_chars"],
    ["a C1 control character inside the body", "a\u0085b", "fr", "invalid_chars"],
    [
      "a C1 control character at the edge, which trim does not remove",
      "\u0085Salut",
      "fr",
      "invalid_chars",
    ],
    ["a DEL character inside the body", "a\u007fb", "fr", "invalid_chars"],
  ])("refuses %s with %s and writes nothing", async (_label, body, locale, code) => {
    const { error } = await send(player, body, locale);

    expect(error?.message).toBe(code);
    expect(await rowsOf(player.id)).toEqual([]);
  });

  it.each([
    ["Unicode blanks around the body", "\u00a0Salut\u3000", "Salut"],
    ["line and paragraph separators around the body", "\u2028Salut\u2029", "Salut"],
    ["a BOM around the body", "\ufeffSalut\ufeff", "Salut"],
  ])("trims %s like String.prototype.trim", async (_label, body, expected) => {
    const author = await createPlayer({ display_name: "Trimmer" });

    await expectSent(author, body);

    const rows = await rowsOf(author.id);
    expect(rows).toHaveLength(1);
    expect(rows[0].body).toBe(expected);
  });

  it("accepts 500 emoji, counted as 500 characters", async () => {
    const author = await createPlayer({ display_name: "Emoji" });

    await expectSent(author, "😀".repeat(500));

    expect(await rowsOf(author.id)).toHaveLength(1);
  });

  it("refuses an author passed by the caller and writes nothing in the name of another player", async () => {
    const other = await createPlayer({ display_name: "Autre" });

    const { error } = await player.client.rpc("send_salon_message", {
      p_body: "usurpation",
      p_locale: "fr",
      p_author_id: other.id,
    });

    expect(error).not.toBeNull();
    expect(await rowsOf(other.id)).toEqual([]);
    expect(await rowsOf(player.id)).toEqual([]);
  });
});

describe("salon_messages, constraints (service role)", () => {
  let author: Player;

  beforeAll(async () => {
    author = await createPlayer({ display_name: "Contraintes" });
  });

  const text = { kind: "text", salon_locale: "fr", body: "ok" };

  it.each([
    ["an unknown kind", { ...text, kind: "shout" }],
    ["an unknown salon_locale", { ...text, salon_locale: "de" }],
    ["a text without a body", { ...text, body: null }],
  ])("refuses %s with 23514", async (_label, row) => {
    const { error } = await admin
      .from("salon_messages")
      .insert({ ...row, author_id: author.id, author_display_name: "Contraintes" });

    expect(error?.code).toBe("23514");
  });

  it("accepts a mythic_pull without a body, with a card, its slug and a draw", async () => {
    const cardId = await createCard("mythic");
    const card = await admin.from("cards").select("slug").eq("id", cardId).single();
    if (card.error) throw card.error;

    const { error } = await admin.from("salon_messages").insert({
      kind: "mythic_pull",
      salon_locale: "fr",
      author_id: author.id,
      author_display_name: "Contraintes",
      card_id: cardId,
      card_slug: card.data.slug,
      draw_id: randomUUID(),
    });

    expect(error).toBeNull();
  });
});

describe("send_salon_message, the limit of 10 messages a minute", () => {
  it("accepts 10 messages, refuses the 11th with rate_limited and writes nothing, while another player still sends", async () => {
    const talker = await createPlayer({ display_name: "Bavard" });
    const neighbour = await createPlayer({ display_name: "Voisin" });
    for (let i = 1; i <= 10; i++) await expectSent(talker, `message ${i}`);

    const { error } = await send(talker, "message 11");

    expect(error?.message).toBe("rate_limited");
    expect(await rowsOf(talker.id)).toHaveLength(10);
    await expectSent(neighbour, "moi je peux");
    expect(await rowsOf(neighbour.id)).toHaveLength(1);
  }, 60_000);

  it("lets exactly 10 of 15 simultaneous sends through, refuses the 5 others with rate_limited and writes 10 rows", async () => {
    const burster = await createPlayer({ display_name: "Rafale" });

    const results = await Promise.all(
      Array.from({ length: 15 }, (_, i) => send(burster, `rafale ${i}`)),
    );

    const refused = results.filter((r) => r.error !== null);
    expect(results.filter((r) => r.error === null)).toHaveLength(10);
    expect(refused).toHaveLength(5);
    expect(refused.map((r) => r.error?.message)).toEqual(Array(5).fill("rate_limited"));
    expect(await rowsOf(burster.id)).toHaveLength(10);
  }, 60_000);

  it("does not count the messages older than a minute", async () => {
    const author = await createPlayer({ display_name: "Ancien" });
    const old = new Date(Date.now() - 2 * 60_000).toISOString();
    const inserted = await admin.from("salon_messages").insert(
      Array.from({ length: 10 }, (_, i) => ({
        kind: "text",
        salon_locale: "fr",
        author_id: author.id,
        author_display_name: "Ancien",
        body: `vieux ${i}`,
        created_at: old,
      })),
    );
    expect(inserted.error).toBeNull();

    await expectSent(author, "récent");

    expect(await rowsOf(author.id)).toHaveLength(11);
  });
});

describe("salon_messages, Realtime and indexes", () => {
  it("is in the supabase_realtime publication", () => {
    const rows = sql(
      `select 1 as found from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'salon_messages'`,
    );

    expect(rows).toHaveLength(1);
  });

  it("has an index on (salon_locale, created_at desc) and an index on (created_at)", () => {
    const definitions = sql<{ indexdef: string }>(
      `select indexdef from pg_indexes where schemaname = 'public' and tablename = 'salon_messages'`,
    ).map((row) => row.indexdef);

    expect(definitions.some((def) => /\(salon_locale, created_at DESC\)/.test(def))).toBe(true);
    expect(definitions.some((def) => /\(created_at\)$/.test(def))).toBe(true);
  });
});
