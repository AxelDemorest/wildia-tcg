import { describe, expect, it, vi } from "vitest";
import { entriesAfterSend, fetchLatestSalonEntries, realtimeInsertAction } from "@/lib/chat/feed";
import { SALON_ENTRY_COLUMNS, SALON_FEED_LIMIT, type SalonEntry } from "@/lib/chat/salon";

// The contract under test:
//   // lib/chat/feed.ts
//   fetchLatestSalonEntries(client, locale): Promise<SalonEntry[]>
//     reads salon_messages with .select(SALON_ENTRY_COLUMNS).eq("salon_locale", locale)
//     .order("created_at", { ascending: false }).limit(SALON_FEED_LIMIT), keeps the rows
//     parseSalonEntry accepts, returns them oldest first; throws Error(error.message) on a read error.
//     `client` is the browser or the server Supabase client (only .from() is used).
//   entriesAfterSend(current, state): SalonEntry[]
//     state is the state of the send action: { ok: true, entry } adds the entry through
//     mergeSalonEntries (an id once); null or { ok: false, ... } returns `current` itself.

function row(id: string, createdAt: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    salon_locale: "fr",
    kind: "text",
    author_id: "author-1",
    author_display_name: "Alice",
    author_avatar_url: null,
    body: `body ${id}`,
    author_palier_tag: null,
    created_at: createdAt,
    ...overrides,
  };
}

function entry(id: string, createdAt: string): SalonEntry {
  return {
    id,
    kind: "text",
    authorId: "author-1",
    authorName: "Alice",
    authorAvatarUrl: null,
    body: `body ${id}`,
    authorPalierTag: null,
    createdAt,
  };
}

//   realtimeInsertAction(row, locale): { action: "add", entry } | { action: "refetch" } | { action: "ignore" }
//     what the live feed does with the raw row of a Realtime INSERT (it carries no embedded card):
//     a row of another locale (or no row) is ignored; a text row of this locale is added as the
//     entry parseSalonEntry builds; a mythic_pull row of this locale asks for the latest entries
//     to be read again (fetchLatestSalonEntries + mergeSalonEntries), as only that read embeds the card.

/** A client whose query builder records each call and resolves to `result` when awaited. */
function fakeClient(result: { data: unknown; error: { message: string } | null }) {
  const calls: Array<[string, unknown[]]> = [];
  const builder: Record<string, unknown> = {
    then: (resolve: (value: unknown) => unknown) => resolve(result),
  };
  for (const name of ["select", "eq", "order", "limit"]) {
    builder[name] = (...args: unknown[]) => {
      calls.push([name, args]);
      return builder;
    };
  }
  const from = vi.fn((table: string) => {
    calls.push(["from", [table]]);
    return builder;
  });
  return { client: { from } as never, calls };
}

describe("fetchLatestSalonEntries", () => {
  it("queries the newest SALON_FEED_LIMIT rows of the locale in salon_messages", async () => {
    const { client, calls } = fakeClient({ data: [], error: null });

    await fetchLatestSalonEntries(client, "en");

    expect(calls).toEqual([
      ["from", ["salon_messages"]],
      ["select", [SALON_ENTRY_COLUMNS]],
      ["eq", ["salon_locale", "en"]],
      ["order", ["created_at", { ascending: false }]],
      ["limit", [SALON_FEED_LIMIT]],
    ]);
  });

  it("returns the entries oldest first, as camelCase SalonEntry", async () => {
    const { client } = fakeClient({
      data: [
        row("c", "2026-12-08T10:03:00Z"),
        row("b", "2026-12-08T10:02:00Z"),
        row("a", "2026-12-08T10:01:00Z"),
      ],
      error: null,
    });

    const entries = await fetchLatestSalonEntries(client, "fr");

    expect(entries).toEqual([
      entry("a", "2026-12-08T10:01:00Z"),
      entry("b", "2026-12-08T10:02:00Z"),
      entry("c", "2026-12-08T10:03:00Z"),
    ]);
  });

  it("drops the rows parseSalonEntry refuses (mythic pull, other locale)", async () => {
    const { client } = fakeClient({
      data: [
        row("pull", "2026-12-08T10:03:00Z", { kind: "mythic_pull", body: null }),
        row("other", "2026-12-08T10:02:00Z", { salon_locale: "en" }),
        row("ok", "2026-12-08T10:01:00Z"),
      ],
      error: null,
    });

    const entries = await fetchLatestSalonEntries(client, "fr");

    expect(entries.map((e) => e.id)).toEqual(["ok"]);
  });

  it("answers an empty list when there is no data", async () => {
    const { client } = fakeClient({ data: null, error: null });

    expect(await fetchLatestSalonEntries(client, "fr")).toEqual([]);
  });

  it("throws the message of a read error", async () => {
    const { client } = fakeClient({ data: null, error: { message: "boom" } });

    await expect(fetchLatestSalonEntries(client, "fr")).rejects.toThrow("boom");
  });
});

describe("entriesAfterSend", () => {
  const current = [entry("a", "2026-12-08T10:01:00Z"), entry("b", "2026-12-08T10:02:00Z")];

  it("adds the entry returned by an accepted send, in date order", () => {
    const sent = entry("c", "2026-12-08T10:03:00Z");

    expect(entriesAfterSend(current, { ok: true, entry: sent })).toEqual([...current, sent]);
  });

  it("keeps an entry once when Realtime already delivered it", () => {
    const sent = entry("b", "2026-12-08T10:02:00Z");

    expect(entriesAfterSend(current, { ok: true, entry: sent })).toEqual(current);
  });

  it("keeps only the SALON_FEED_LIMIT most recent entries", () => {
    const full = Array.from({ length: SALON_FEED_LIMIT }, (_, i) =>
      entry(`e${i}`, new Date(Date.UTC(2026, 11, 8, 10, 0, i)).toISOString()),
    );
    const sent = entry("new", "2026-12-08T11:00:00Z");

    const result = entriesAfterSend(full, { ok: true, entry: sent });

    expect(result).toHaveLength(SALON_FEED_LIMIT);
    expect(result.at(-1)).toEqual(sent);
    expect(result.some((e) => e.id === "e0")).toBe(false);
  });

  it("returns the current entries untouched for a refused send", () => {
    expect(entriesAfterSend(current, { ok: false, error: "rate_limited" })).toBe(current);
  });

  it("returns the current entries untouched when no send happened yet", () => {
    expect(entriesAfterSend(current, null)).toBe(current);
  });
});

describe("realtimeInsertAction", () => {
  it("adds the entry of a text row of this locale", () => {
    const action = realtimeInsertAction(row("a", "2026-12-08T10:01:00Z"), "fr");

    expect(action).toEqual({ action: "add", entry: entry("a", "2026-12-08T10:01:00Z") });
  });

  it("asks to read the latest entries again for a raw mythic_pull row of this locale", () => {
    const pull = row("pull", "2026-12-08T10:03:00Z", {
      kind: "mythic_pull",
      body: null,
      card_id: "card-1",
      card_slug: "snow-leopard",
      draw_id: "draw-1",
      pull_count: 1,
    });

    expect(realtimeInsertAction(pull, "fr")).toEqual({ action: "refetch" });
  });

  it.each([
    ["text", {}],
    ["mythic_pull", { kind: "mythic_pull", body: null }],
  ])("ignores a %s row of another locale", (_label, overrides) => {
    const other = row("x", "2026-12-08T10:01:00Z", { salon_locale: "en", ...overrides });

    expect(realtimeInsertAction(other, "fr")).toEqual({ action: "ignore" });
  });

  it("ignores something that is not a row", () => {
    expect(realtimeInsertAction(null, "fr")).toEqual({ action: "ignore" });
    expect(realtimeInsertAction("nope", "fr")).toEqual({ action: "ignore" });
  });
});
