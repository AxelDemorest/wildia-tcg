/**
 * The salon, the public chat thread of the home page (CYR-108): the table salon_messages and the
 * function send_salon_message, through the public API. The limit of 10 messages a minute is
 * applied in SQL only, so a direct REST call cannot get around it.
 * Runs against the local Supabase: npm run test:integration (see docs/testing.md).
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { parseOpenBoosterResult, type DrawnCard } from "@/lib/boosters/open-result";
import { openShopSlotRpcArgs } from "@/lib/boosters/open-shop-slot";
import { parseBoosterShopOffer } from "@/lib/boosters/shop";
import { fetchLatestSalonEntries } from "@/lib/chat/feed";
import { parseSalonEntry, SALON_ENTRY_COLUMNS } from "@/lib/chat/salon";
import {
  addTeamMember,
  admin,
  balanceOf,
  cleanup,
  createBooster,
  createCard,
  createPlayer,
  drawsOf,
  giveCoins,
  grantCard,
  setShopSlot,
  shopSlotExhaustionOf,
  sql,
  uniqueName,
  visitor,
  waitForShopWindowMargin,
  type Player,
} from "./supabase";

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
  const playerName = uniqueName("Joueur Salon");

  beforeAll(async () => {
    player = await createPlayer({ display_name: playerName });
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
      authorName: playerName,
      authorAvatarUrl: AVATAR,
    });
  });

  it("keeps the name and the avatar of the day it was sent when the profile changes later", async () => {
    const originalName = uniqueName("Origine");
    const author = await createPlayer({ display_name: originalName });
    await admin.from("profiles").update({ avatar_url: AVATAR }).eq("id", author.id);
    await expectSent(author, "figé");

    const change = await admin
      .from("profiles")
      .update({
        display_name: uniqueName("Nouveau"),
        avatar_url: "https://lh3.googleusercontent.com/a/autre",
      })
      .eq("id", author.id);
    expect(change.error).toBeNull();

    const rows = await rowsOf(author.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      author_display_name: originalName,
      author_avatar_url: AVATAR,
    });
  });
});

describe("send_salon_message, one thread per locale", () => {
  it.each([
    ["fr", "en"],
    ["en", "fr"],
  ])("a message sent to %s is not in the %s thread", async (sent, other) => {
    const author = await createPlayer({ display_name: uniqueName("Polyglotte") });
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
    player = await createPlayer({ display_name: uniqueName("Rigoureux") });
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
    const author = await createPlayer({ display_name: uniqueName("Trimmer") });

    await expectSent(author, body);

    const rows = await rowsOf(author.id);
    expect(rows).toHaveLength(1);
    expect(rows[0].body).toBe(expected);
  });

  it("accepts 500 emoji, counted as 500 characters", async () => {
    const author = await createPlayer({ display_name: uniqueName("Emoji") });

    await expectSent(author, "😀".repeat(500));

    expect(await rowsOf(author.id)).toHaveLength(1);
  });

  it("refuses an author passed by the caller and writes nothing in the name of another player", async () => {
    const other = await createPlayer({ display_name: uniqueName("Autre") });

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
  let constraintName: string;

  beforeAll(async () => {
    constraintName = uniqueName("Contraintes");
    author = await createPlayer({ display_name: constraintName });
  });

  const text = { kind: "text", salon_locale: "fr", body: "ok" };

  it.each([
    ["an unknown kind", { ...text, kind: "shout" }],
    ["an unknown salon_locale", { ...text, salon_locale: "de" }],
    ["a text without a body", { ...text, body: null }],
  ])("refuses %s with 23514", async (_label, row) => {
    const { error } = await admin
      .from("salon_messages")
      .insert({ ...row, author_id: author.id, author_display_name: constraintName });

    expect(error?.code).toBe("23514");
  });

  it("refuses a text with a pull_count of 2 with 23514", async () => {
    const { error } = await admin.from("salon_messages").insert({
      ...text,
      author_id: author.id,
      author_display_name: constraintName,
      pull_count: 2,
    });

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
      author_display_name: constraintName,
      card_id: cardId,
      card_slug: card.data.slug,
      draw_id: randomUUID(),
    });

    expect(error).toBeNull();
  });
});

describe("send_salon_message, the limit of 10 messages a minute", () => {
  it("accepts 10 messages, refuses the 11th with rate_limited and writes nothing, while another player still sends", async () => {
    const talker = await createPlayer({ display_name: uniqueName("Bavard") });
    const neighbour = await createPlayer({ display_name: uniqueName("Voisin") });
    for (let i = 1; i <= 10; i++) await expectSent(talker, `message ${i}`);

    const { error } = await send(talker, "message 11");

    expect(error?.message).toBe("rate_limited");
    expect(await rowsOf(talker.id)).toHaveLength(10);
    await expectSent(neighbour, "moi je peux");
    expect(await rowsOf(neighbour.id)).toHaveLength(1);
  }, 60_000);

  it("lets exactly 10 of 15 simultaneous sends through, refuses the 5 others with rate_limited and writes 10 rows", async () => {
    const burster = await createPlayer({ display_name: uniqueName("Rafale") });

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
    const oldName = uniqueName("Ancien");
    const author = await createPlayer({ display_name: oldName });
    const old = new Date(Date.now() - 2 * 60_000).toISOString();
    const inserted = await admin.from("salon_messages").insert(
      Array.from({ length: 10 }, (_, i) => ({
        kind: "text",
        salon_locale: "fr",
        author_id: author.id,
        author_display_name: oldName,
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

// The retention of the salon (CYR-110): 24 hours, purged every hour by pg_cron and hidden by RLS.

const PURGE_JOB = "purge-salon-messages";

/**
 * Writes four entries of the author, aged with the clock of the database (never the one of Node):
 * two just over 24 hours old (a French text, an English mythic_pull) and two just under (an
 * English text, a French mythic_pull). Returns the ids of each pair.
 */
async function seedAroundTheWindow(authorId: string, name: string) {
  const cardId = await createCard("mythic");
  const card = await admin.from("cards").select("slug").eq("id", cardId).single();
  if (card.error) throw card.error;
  const rows = sql<{ id: string; age: "old" | "recent" }>(
    `with inserted as (
       insert into public.salon_messages
         (kind, salon_locale, author_id, author_display_name, body, card_id, card_slug, draw_id, created_at)
       values
         ('text', 'fr', '${authorId}', '${name}', 'vieux texte', null, null, null, now() - interval '24 hours 5 minutes'),
         ('mythic_pull', 'en', '${authorId}', '${name}', null, '${cardId}', '${card.data.slug}', gen_random_uuid(), now() - interval '24 hours 5 minutes'),
         ('text', 'en', '${authorId}', '${name}', 'texte récent', null, null, null, now() - interval '23 hours 55 minutes'),
         ('mythic_pull', 'fr', '${authorId}', '${name}', null, '${cardId}', '${card.data.slug}', gen_random_uuid(), now() - interval '23 hours 55 minutes')
       returning id, created_at
     )
     select id, case when created_at < now() - interval '24 hours' then 'old' else 'recent' end as age
     from inserted`,
  );
  return {
    old: rows.filter((row) => row.age === "old").map((row) => row.id),
    recent: rows.filter((row) => row.age === "recent").map((row) => row.id),
  };
}

async function surviving(ids: string[]) {
  const { data, error } = await admin.from("salon_messages").select("id").in("id", ids);
  if (error) throw error;
  return (data ?? []).map((row) => row.id).sort();
}

describe("salon retention, the hourly purge", () => {
  it("has exactly one active job purge-salon-messages, every hour, run by postgres", () => {
    const jobs = sql<{ schedule: string; active: boolean; username: string }>(
      `select schedule, active, username from cron.job where jobname = '${PURGE_JOB}'`,
    );

    expect(jobs).toEqual([{ schedule: "0 * * * *", active: true, username: "postgres" }]);
  });

  it("deletes the texts and the mythic_pull entries, in both locales, older than 24 hours when the job command runs, and keeps the others", async () => {
    const purgedName = uniqueName("Purgé");
    const author = await createPlayer({ display_name: purgedName });
    const { old, recent } = await seedAroundTheWindow(author.id, purgedName);
    expect(old).toHaveLength(2);
    expect(recent).toHaveLength(2);
    const [job] = sql<{ command: string }>(
      `select command from cron.job where jobname = '${PURGE_JOB}'`,
    );
    expect(job).toBeDefined();

    const [result] = sql<Record<string, unknown>>(job.command);

    expect(await surviving(old)).toEqual([]);
    expect(await surviving(recent)).toEqual([...recent].sort());
    expect(Number(Object.values(result)[0])).toBeGreaterThanOrEqual(2);
  });
});

describe("salon retention, the read window", () => {
  it("shows a visitor and a signed-in player only the entries of the last 24 hours", async () => {
    const windowName = uniqueName("Fenêtre");
    const author = await createPlayer({ display_name: windowName });
    const reader = await createPlayer({ display_name: uniqueName("Lecteur") });
    const { recent } = await seedAroundTheWindow(author.id, windowName);

    for (const client of [visitor, reader.client]) {
      const seen = await client.from("salon_messages").select("id").eq("author_id", author.id);

      expect(seen.error).toBeNull();
      expect((seen.data ?? []).map((row) => row.id).sort()).toEqual([...recent].sort());
    }
  });
});

// The announcements of the mythic pulls (CYR-109): written by the opening itself, in its transaction.

const PULL_COST = 100;

/** Gives the player the coins and a booster in an emplacement of their current offre; returns where. */
async function playerWithBooster(
  rarityWeights: Record<string, number>,
  { slots = 5, name = uniqueName("Tireur") }: { slots?: number; name?: string } = {},
) {
  const player = await createPlayer({ display_name: name });
  const avatar = await admin.from("profiles").update({ avatar_url: AVATAR }).eq("id", player.id);
  if (avatar.error) throw avatar.error;
  await giveCoins(player.id, 1000);
  const boosterId = await createBooster(rarityWeights, PULL_COST, true, slots, 0);
  const offer = await player.client.rpc("get_booster_shop_offer");
  if (offer.error) throw offer.error;
  const windowIndex = parseBoosterShopOffer(offer.data).windowIndex;
  await setShopSlot(player.id, windowIndex, 0, boosterId);
  return { player, name, boosterId, windowIndex, slotIndex: 0 };
}

async function openFromShop(
  player: Player,
  windowIndex: number,
  slotIndex: number,
  locale: "fr" | "en",
) {
  const { data, error } = await player.client.rpc(
    "open_booster_shop_slot",
    openShopSlotRpcArgs(windowIndex, slotIndex, locale),
  );
  expect(error).toBeNull();
  return parseOpenBoosterResult(data);
}

/** The announcements written for a draw, read without RLS. */
async function pullsOfDraw(drawId: string) {
  const { data, error } = await admin
    .from("salon_messages")
    .select("*")
    .eq("kind", "mythic_pull")
    .eq("draw_id", drawId);
  if (error) throw error;
  return data;
}

function mythicsOf(cards: DrawnCard[]) {
  return cards.filter((card) => card.rarity === "mythic");
}

function occurrences(cards: DrawnCard[]) {
  const count = new Map<string, number>();
  for (const card of cards) count.set(card.cardId, (count.get(card.cardId) ?? 0) + 1);
  return count;
}

/**
 * Opens the slot as the player inside ONE statement that always ends by raising: the whole
 * transaction (including the demotion of the other mythic cards to legendary, which makes
 * `cardId` the only mythic card of the catalogue) is rolled back by the database itself, so
 * nothing durable changes whatever happens to this process. The announcements are read in the
 * same transaction and come back in the message of the error. `sql()` runs a single statement,
 * hence the DO block instead of begin ... rollback.
 */
function openAloneMythicInRolledBackTransaction(
  playerId: string,
  cardId: string,
  windowIndex: number,
  slotIndex: number,
) {
  const claims = JSON.stringify({ sub: playerId, role: "authenticated" });
  let failure: unknown;
  try {
    sql(`do $$
declare
  v_result jsonb;
  v_rows jsonb;
begin
  update public.cards set rarity = 'legendary' where rarity = 'mythic' and id <> '${cardId}';
  perform set_config('request.jwt.claims', '${claims}', true);
  set local role authenticated;
  v_result := public.open_booster_shop_slot(${windowIndex}, ${slotIndex}, 'fr');
  select coalesce(jsonb_agg(jsonb_build_object('card_id', m.card_id, 'pull_count', m.pull_count)), '[]'::jsonb)
  into v_rows
  from public.salon_messages m
  where m.kind = 'mythic_pull' and m.draw_id = (v_result ->> 'draw_id')::uuid;
  raise exception 'ROLLED_BACK:%', jsonb_build_object('result', v_result, 'rows', v_rows);
end
$$`);
  } catch (error) {
    failure = error;
  }
  const text =
    failure instanceof Error
      ? `${failure.message}\n${String((failure as { stderr?: unknown }).stderr ?? "")}`
      : "";
  const found = /ROLLED_BACK:(\{.*\})/.exec(text);
  if (!found) throw failure ?? new Error("the transaction did not end by its rollback");
  return JSON.parse(found[1]) as {
    result: unknown;
    rows: { card_id: string; pull_count: number }[];
  };
}

describe("a mythic pull announced in the salon, from the shop", () => {
  beforeEach(() => waitForShopWindowMargin(30), 45_000);

  it("writes one announcement per distinct mythic card of the draw, with its quantity and the identity of the player, in the salon of the locale only", async () => {
    await createCard("mythic");
    await createCard("mythic");
    const { player, name, windowIndex, slotIndex } = await playerWithBooster({ mythic: 1 });

    const result = await openFromShop(player, windowIndex, slotIndex, "fr");

    const mythics = mythicsOf(result.cards);
    expect(mythics).toHaveLength(5);
    const expected = occurrences(mythics);
    const rows = await pullsOfDraw(result.drawId);
    expect(rows.map((row) => row.card_id).sort()).toEqual([...expected.keys()].sort());
    for (const row of rows) {
      expect(row).toMatchObject({
        kind: "mythic_pull",
        salon_locale: "fr",
        author_id: player.id,
        author_display_name: name,
        author_avatar_url: AVATAR,
        draw_id: result.drawId,
        body: null,
      });
      expect(row.pull_count).toBe(expected.get(row.card_id));
      expect(row.card_slug).toBe(mythics.find((card) => card.cardId === row.card_id)?.slug);
    }
    expect(rows.reduce((sum, row) => sum + row.pull_count, 0)).toBe(mythics.length);
    expect(rows.filter((row) => row.salon_locale === "en")).toEqual([]);
  });

  it("lets a visitor read a real opening in the French salon as a mythic_pull entry of its author", async () => {
    await createCard("mythic");
    const { player, windowIndex, slotIndex } = await playerWithBooster({ mythic: 1 });
    const result = await openFromShop(player, windowIndex, slotIndex, "fr");

    const entries = await fetchLatestSalonEntries(visitor, "fr");

    const mine = entries.filter(
      (entry) => entry.kind === "mythic_pull" && entry.drawId === result.drawId,
    );
    expect(mine.length).toBeGreaterThan(0);
    for (const entry of mine) expect(entry.authorId).toBe(player.id);
  });

  it("groups a card drawn twice into one announcement of quantity 2, in a transaction rolled back", async () => {
    const cardId = await createCard("mythic");
    const { player, windowIndex, slotIndex } = await playerWithBooster({ mythic: 1 }, { slots: 2 });

    const { result, rows } = openAloneMythicInRolledBackTransaction(
      player.id,
      cardId,
      windowIndex,
      slotIndex,
    );

    expect(parseOpenBoosterResult(result).cards.map((card) => card.cardId)).toEqual([
      cardId,
      cardId,
    ]);
    expect(rows).toEqual([{ card_id: cardId, pull_count: 2 }]);
    expect(await drawsOf(player.id)).toEqual([]);
    expect(await pullsOfDraw((result as { draw_id: string }).draw_id)).toEqual([]);
  });

  it("writes the announcements in the English salon, and none in the French one, for an opening in en", async () => {
    await createCard("mythic");
    const { player, windowIndex, slotIndex } = await playerWithBooster({ mythic: 1 });

    const result = await openFromShop(player, windowIndex, slotIndex, "en");

    const rows = await pullsOfDraw(result.drawId);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.map((row) => row.salon_locale)).toEqual(Array(rows.length).fill("en"));
  });

  it("writes no announcement for a draw of legendary and epic cards", async () => {
    await createCard("legendary");
    await createCard("epic");
    const { player, windowIndex, slotIndex } = await playerWithBooster({ legendary: 1, epic: 1 });

    const result = await openFromShop(player, windowIndex, slotIndex, "fr");

    expect(result.cards).toHaveLength(5);
    expect(await pullsOfDraw(result.drawId)).toEqual([]);
  });

  it("writes no announcement when the shop opening gets no locale, and still draws", async () => {
    await createCard("mythic");
    const { player, windowIndex, slotIndex } = await playerWithBooster({ mythic: 1 });

    const { data, error } = await player.client.rpc("open_booster_shop_slot", {
      p_window_index: windowIndex,
      p_slot_index: slotIndex,
    });

    expect(error).toBeNull();
    const result = parseOpenBoosterResult(data);
    expect(mythicsOf(result.cards)).toHaveLength(5);
    expect(await pullsOfDraw(result.drawId)).toEqual([]);
  });

  it("refuses an unknown locale with invalid_locale before any debit, and keeps the emplacement, the draws and the salon untouched", async () => {
    await createCard("mythic");
    const { player, windowIndex, slotIndex } = await playerWithBooster({ mythic: 1 });
    const balance = await balanceOf(player.id);

    const { error } = await player.client.rpc("open_booster_shop_slot", {
      ...openShopSlotRpcArgs(windowIndex, slotIndex, "fr"),
      p_salon_locale: "de",
    });

    expect(error?.message).toBe("invalid_locale");
    expect(await balanceOf(player.id)).toBe(balance);
    const slots = await shopSlotExhaustionOf(player.id, windowIndex);
    expect(slots.find((slot) => slot.slot_index === slotIndex)).toMatchObject({
      opened_at: null,
      draw_id: null,
    });
    expect(await drawsOf(player.id)).toEqual([]);
    expect(await rowsOf(player.id)).toEqual([]);
  });

  it("keeps the limit of 10 text messages a minute after an opening with announcements: 10 accepted, the 11th rate_limited", async () => {
    await createCard("mythic");
    const { player, windowIndex, slotIndex } = await playerWithBooster({ mythic: 1 });
    const result = await openFromShop(player, windowIndex, slotIndex, "fr");
    expect((await pullsOfDraw(result.drawId)).length).toBeGreaterThan(0);

    for (let i = 1; i <= 10; i++) await expectSent(player, `après tirage ${i}`);
    const { error } = await send(player, "après tirage 11");

    expect(error?.message).toBe("rate_limited");
  }, 60_000);
});

describe("open_booster_pack, the announcements written for the server", () => {
  it("writes no announcement without a salon locale", async () => {
    await createCard("mythic");
    const player = await createPlayer({ display_name: uniqueName("Sans salon") });
    await giveCoins(player.id, 1000);
    const boosterId = await createBooster({ mythic: 1 }, PULL_COST, true, 3);

    const { data, error } = await admin.rpc("open_booster_pack", {
      p_booster_id: boosterId,
      p_user_id: player.id,
    });

    expect(error).toBeNull();
    const result = parseOpenBoosterResult(data);
    expect(mythicsOf(result.cards)).toHaveLength(3);
    expect(await pullsOfDraw(result.drawId)).toEqual([]);
  });

  it("writes the announcements in the salon of the locale, in the name of p_user_id", async () => {
    await createCard("mythic");
    const salonName = uniqueName("Pour le salon");
    const player = await createPlayer({ display_name: salonName });
    await giveCoins(player.id, 1000);
    const boosterId = await createBooster({ mythic: 1 }, PULL_COST, true, 3);

    const { data, error } = await admin.rpc("open_booster_pack", {
      p_booster_id: boosterId,
      p_user_id: player.id,
      p_salon_locale: "en",
    });

    expect(error).toBeNull();
    const result = parseOpenBoosterResult(data);
    const rows = await pullsOfDraw(result.drawId);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row).toMatchObject({
        salon_locale: "en",
        author_id: player.id,
        author_display_name: salonName,
      });
    }
    expect(rows.reduce((sum, row) => sum + row.pull_count, 0)).toBe(3);
  });
});

describe("the salon feed, an announcement read with its card", () => {
  it("reads the name in the locale of the salon, the image, the focus, the farm of one card and the quantity", async () => {
    const cardId = await createCard("mythic", 0.009839);
    const art = await admin
      .from("cards")
      .update({ image_path: "test/salon-pull.png", image_focus_x: 20, image_focus_y: 80 })
      .eq("id", cardId);
    if (art.error) throw art.error;
    const names = await admin.from("card_translations").insert([
      { card_id: cardId, locale: "fr", name: "Panthère test", description: "Test." },
      { card_id: cardId, locale: "en", name: "Test panther", description: "Test." },
    ]);
    if (names.error) throw names.error;
    const announcerName = uniqueName("Annonceur");
    const author = await createPlayer({ display_name: announcerName });
    const slug = (await admin.from("cards").select("slug").eq("id", cardId).single()).data?.slug;
    const drawId = randomUUID();
    const base = {
      kind: "mythic_pull",
      author_id: author.id,
      author_display_name: announcerName,
      card_id: cardId,
      card_slug: slug,
      draw_id: drawId,
    };
    const inserted = await admin.from("salon_messages").insert([
      { ...base, salon_locale: "fr", pull_count: 1 },
      { ...base, salon_locale: "en", pull_count: 2 },
    ]);
    expect(inserted.error).toBeNull();

    const english = (await fetchLatestSalonEntries(visitor, "en")).find(
      (entry) => entry.kind === "mythic_pull" && entry.drawId === drawId,
    );
    const french = (await fetchLatestSalonEntries(visitor, "fr")).find(
      (entry) => entry.kind === "mythic_pull" && entry.drawId === drawId,
    );

    expect(english).toMatchObject({
      kind: "mythic_pull",
      authorId: author.id,
      quantity: 2,
      card: {
        id: cardId,
        name: "Test panther",
        imagePath: "test/salon-pull.png",
        focusX: 20,
        focusY: 80,
      },
    });
    const farm = english?.kind === "mythic_pull" ? english.card.farmPerHour : Number.NaN;
    expect(farm).toBeCloseTo(35.4, 1);
    expect(french).toMatchObject({ quantity: 1, card: { name: "Panthère test" } });
  });
});

// The palier tag of an author, frozen on the entry when it is written (ADR 0008): the column
// salon_messages.author_palier_tag, read by the feed as the entry's authorPalierTag. The tag is the
// visible one (visiblePalierTag): the chosen palier, held, named in the salon's locale; none for a
// profile that is not public or a super administrateur.

/** A common card farming 252 coins per hour: enough debit for the palier 1 (Naturaliste / Naturalist). */
async function giveNaturalisteDebit(playerId: string) {
  await grantCard(playerId, await createCard("common", 252 / 3600));
}

async function choosePalier(playerId: string, palierId: number | null) {
  const { error } = await admin.rpc("set_player_palier_tag", {
    p_user_id: playerId,
    p_palier_id: palierId,
  });
  expect(error).toBeNull();
}

async function playerWithChosenTag(): Promise<Player> {
  const player = await createPlayer({ display_name: uniqueName("Tag Salon") });
  await giveNaturalisteDebit(player.id);
  await choosePalier(player.id, 1);
  return player;
}

async function tagsOf(authorId: string): Promise<(string | null)[]> {
  const { data, error } = await admin
    .from("salon_messages")
    .select("author_palier_tag")
    .eq("author_id", authorId)
    .order("created_at");
  if (error) throw error;
  return data.map((row) => row.author_palier_tag as string | null);
}

describe("send_salon_message, the palier tag frozen on the entry", () => {
  it("stores the chosen palier's name in the language of the salon, and the feed reads it from the table", async () => {
    const player = await playerWithChosenTag();
    await expectSent(player, "tag fr", "fr");
    await expectSent(player, "tag en", "en");

    const french = await fetchLatestSalonEntries(visitor, "fr");
    const english = await fetchLatestSalonEntries(visitor, "en");

    expect(french.find((e) => e.authorId === player.id)?.authorPalierTag).toBe("Naturaliste");
    expect(english.find((e) => e.authorId === player.id)?.authorPalierTag).toBe("Naturalist");
  });

  it("keeps the tag of the day it was sent when the palier choice or the binder changes later", async () => {
    const player = await playerWithChosenTag();
    await expectSent(player, "avant");

    await choosePalier(player.id, null);
    await admin.from("user_cards").delete().eq("user_id", player.id);
    await admin.from("profiles").update({ is_public: false }).eq("id", player.id);

    expect(await tagsOf(player.id)).toEqual(["Naturaliste"]);
    await expectSent(player, "après");
    expect(await tagsOf(player.id)).toEqual(["Naturaliste", null]);
  });

  it("stores no tag when the player holds a palier but chose none", async () => {
    const player = await createPlayer();
    await giveNaturalisteDebit(player.id);
    await expectSent(player, "sans choix");

    expect(await tagsOf(player.id)).toEqual([null]);
  });

  it("stores no tag for a player whose profile is not public", async () => {
    const player = await playerWithChosenTag();
    const { error } = await admin.from("profiles").update({ is_public: false }).eq("id", player.id);
    expect(error).toBeNull();
    await expectSent(player, "privé");

    expect(await tagsOf(player.id)).toEqual([null]);
  });

  it("stores no tag for a super administrateur", async () => {
    const player = await playerWithChosenTag();
    await addTeamMember(player.id, "super_admin");
    await expectSent(player, "chef");

    expect(await tagsOf(player.id)).toEqual([null]);
  });

  it("stores no tag when the chosen palier is no longer held, the choice being kept and the profile public", async () => {
    const player = await createPlayer({ display_name: uniqueName("Tag Perdu") });
    const cardId = await createCard("common", 252 / 3600);
    await grantCard(player.id, cardId);
    await choosePalier(player.id, 1);
    try {
      const { error } = await admin.from("cards").update({ farm_rate_base: 0 }).eq("id", cardId);
      expect(error).toBeNull();
      await expectSent(player, "palier perdu");

      expect(await tagsOf(player.id)).toEqual([null]);
    } finally {
      await admin
        .from("cards")
        .update({ farm_rate_base: 252 / 3600 })
        .eq("id", cardId);
    }
  });

  it("the trigger overwrites a tag carried by the insert", async () => {
    const player = await playerWithChosenTag();
    const bare = await createPlayer({ display_name: uniqueName("Sans Tag") });
    const insertForged = async (authorId: string, name: string) => {
      const { error } = await admin.from("salon_messages").insert({
        kind: "text",
        salon_locale: "fr",
        author_id: authorId,
        author_display_name: name,
        body: "forgé",
        author_palier_tag: "Forgé",
      });
      expect(error).toBeNull();
    };
    await insertForged(player.id, "Tag Forgé");
    await insertForged(bare.id, "Sans Tag");

    expect(await tagsOf(player.id)).toEqual(["Naturaliste"]);
    expect(await tagsOf(bare.id)).toEqual([null]);
  });
});

describe("a mythic pull announced in the salon, with the palier tag frozen", () => {
  beforeEach(() => waitForShopWindowMargin(30), 45_000);

  it("sets the tag of the player on the mythic_pull rows the opening writes", async () => {
    await createCard("mythic");
    const { player, windowIndex, slotIndex } = await playerWithBooster({ mythic: 1 });
    await giveNaturalisteDebit(player.id);
    await choosePalier(player.id, 1);

    const result = await openFromShop(player, windowIndex, slotIndex, "fr");

    const rows = await pullsOfDraw(result.drawId);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.map((row) => row.author_palier_tag)).toEqual(
      Array(rows.length).fill("Naturaliste"),
    );
  });
});
