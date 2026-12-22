import { describe, expect, it } from "vitest";
import {
  mergeSalonEntries,
  parseSalonEntry,
  SALON_FEED_LIMIT,
  type SalonEntry,
} from "@/lib/chat/salon";

// The contract under test:
//   // lib/chat/salon.ts
//   SALON_FEED_LIMIT: number                       the entries kept in the feed
//   SALON_ENTRY_COLUMNS: string                    the columns read from salon_messages
//   parseSalonEntry(row: unknown, locale: "fr" | "en"): SalonEntry | null
//   mergeSalonEntries(current: SalonEntry[], incoming: SalonEntry[]): SalonEntry[]
// A row is a salon_messages row (snake_case); a SalonEntry is its camelCase text entry.

const row = {
  id: "11111111-1111-4111-8111-111111111111",
  salon_locale: "fr",
  kind: "text",
  author_id: "22222222-2222-4222-8222-222222222222",
  author_display_name: "Lynx",
  author_avatar_url: "https://lh3.googleusercontent.com/a/abc",
  body: "Salut",
  created_at: "2026-12-08T10:00:00+00:00",
};

describe("parseSalonEntry", () => {
  it("turns a valid text row into a camelCase entry", () => {
    expect(parseSalonEntry(row, "fr")).toEqual({
      id: row.id,
      kind: "text",
      authorId: row.author_id,
      authorName: "Lynx",
      authorAvatarUrl: "https://lh3.googleusercontent.com/a/abc",
      body: "Salut",
      createdAt: row.created_at,
    });
  });

  it("keeps a null author name and a null avatar as null", () => {
    const entry = parseSalonEntry(
      { ...row, author_display_name: null, author_avatar_url: null },
      "fr",
    );

    expect(entry).not.toBeNull();
    expect(entry?.authorName).toBeNull();
    expect(entry?.authorAvatarUrl).toBeNull();
  });

  it("answers null for a row of another locale", () => {
    expect(parseSalonEntry({ ...row, salon_locale: "en" }, "fr")).toBeNull();
  });

  it("answers null for a text row without a body", () => {
    expect(parseSalonEntry({ ...row, body: null }, "fr")).toBeNull();
  });

  it("answers null for a row without an id", () => {
    const withoutId: Record<string, unknown> = { ...row };
    delete withoutId.id;

    expect(parseSalonEntry(withoutId, "fr")).toBeNull();
  });
});

const pullRow = {
  id: "33333333-3333-4333-8333-333333333333",
  salon_locale: "en",
  kind: "mythic_pull",
  author_id: "22222222-2222-4222-8222-222222222222",
  author_display_name: "Lynx",
  author_avatar_url: "https://lh3.googleusercontent.com/a/abc",
  body: null,
  card_id: "44444444-4444-4444-8444-444444444444",
  card_slug: "snow-leopard",
  draw_id: "55555555-5555-4555-8555-555555555555",
  pull_count: 1,
  created_at: "2026-12-08T10:00:00+00:00",
  cards: {
    slug: "snow-leopard",
    image_path: "cards/snow-leopard.png",
    image_focus_x: 20,
    image_focus_y: 80,
    farm_rate_base: 0.009839,
    card_translations: [
      { locale: "fr", name: "Panthère des neiges" },
      { locale: "en", name: "Snow leopard" },
    ],
  },
};

describe("parseSalonEntry, a mythic pull", () => {
  it("turns a row with its embedded card into a mythic_pull entry named in the locale of the salon", () => {
    const entry = parseSalonEntry(pullRow, "en");

    expect(entry).toMatchObject({
      id: pullRow.id,
      kind: "mythic_pull",
      authorId: pullRow.author_id,
      authorName: "Lynx",
      authorAvatarUrl: pullRow.author_avatar_url,
      createdAt: pullRow.created_at,
      drawId: pullRow.draw_id,
      card: {
        id: pullRow.card_id,
        slug: "snow-leopard",
        name: "Snow leopard",
        imagePath: "cards/snow-leopard.png",
        focusX: 20,
        focusY: 80,
      },
    });
  });

  it("names the card in French in the French salon", () => {
    const entry = parseSalonEntry({ ...pullRow, salon_locale: "fr" }, "fr");

    expect(entry).toMatchObject({ kind: "mythic_pull", card: { name: "Panthère des neiges" } });
  });

  it("reads the quantity of the pull", () => {
    const entry = parseSalonEntry({ ...pullRow, pull_count: 3 }, "en");

    expect(entry).toMatchObject({ kind: "mythic_pull", quantity: 3 });
  });

  it("gives the farm of one card per hour: farm_rate_base times 3600, without rounding it", () => {
    const entry = parseSalonEntry(pullRow, "en");

    expect(entry).toMatchObject({ kind: "mythic_pull" });
    const farm = entry?.kind === "mythic_pull" ? entry.card.farmPerHour : Number.NaN;
    expect(farm).toBeCloseTo(0.009839 * 3600, 6);
  });

  it("falls back on the slug when the embedded card has no translation at all", () => {
    const entry = parseSalonEntry(
      { ...pullRow, cards: { ...pullRow.cards, card_translations: [] } },
      "en",
    );

    expect(entry).toMatchObject({ kind: "mythic_pull", card: { name: "snow-leopard" } });
  });

  it("falls back on the French name when the locale of the salon has no translation", () => {
    const entry = parseSalonEntry(
      {
        ...pullRow,
        cards: {
          ...pullRow.cards,
          card_translations: [{ locale: "fr", name: "Panthère des neiges" }],
        },
      },
      "en",
    );

    expect(entry).toMatchObject({ kind: "mythic_pull", card: { name: "Panthère des neiges" } });
  });

  it("answers null for a pull row of another locale", () => {
    expect(parseSalonEntry(pullRow, "fr")).toBeNull();
  });

  it("answers null for a pull row without its card (raw Realtime row)", () => {
    expect(parseSalonEntry({ ...pullRow, cards: undefined }, "en")).toBeNull();
    expect(parseSalonEntry({ ...pullRow, cards: null }, "en")).toBeNull();
  });
});

function entry(id: string, createdAt: string): SalonEntry {
  return {
    id,
    kind: "text",
    authorId: "22222222-2222-4222-8222-222222222222",
    authorName: "Lynx",
    authorAvatarUrl: null,
    body: id,
    createdAt,
  };
}

const at = (minute: number) => new Date(Date.UTC(2026, 11, 8, 10, minute)).toISOString();

describe("mergeSalonEntries", () => {
  it("orders the entries by created_at even when they arrive out of order", () => {
    const merged = mergeSalonEntries(
      [entry("b", at(2)), entry("d", at(4))],
      [entry("c", at(3)), entry("a", at(1))],
    );

    expect(merged.map((e) => e.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("keeps once an id received twice", () => {
    const merged = mergeSalonEntries([entry("a", at(1))], [entry("a", at(1)), entry("b", at(2))]);

    expect(merged.map((e) => e.id)).toEqual(["a", "b"]);
  });

  it("keeps a previously attached palier tag when the same id arrives without one", () => {
    const tagged = { ...entry("a", at(1)), authorPalierTag: "Naturaliste" };
    const raw = entry("a", at(1));

    const merged = mergeSalonEntries([tagged], [raw]);

    expect(merged[0]?.authorPalierTag).toBe("Naturaliste");
  });

  it("replaces a palier tag when the incoming entry carries the current one", () => {
    const previous = { ...entry("a", at(1)), authorPalierTag: "Naturaliste" };
    const current = { ...entry("a", at(1)), authorPalierTag: null };

    const merged = mergeSalonEntries([previous], [current]);

    expect(merged[0]?.authorPalierTag).toBeNull();
  });

  it("keeps only the SALON_FEED_LIMIT most recent entries", () => {
    const current = Array.from({ length: SALON_FEED_LIMIT }, (_, i) => entry(`old-${i}`, at(i)));
    const incoming = [
      entry("new-1", at(SALON_FEED_LIMIT)),
      entry("new-2", at(SALON_FEED_LIMIT + 1)),
    ];

    const merged = mergeSalonEntries(current, incoming);

    expect(merged).toHaveLength(SALON_FEED_LIMIT);
    expect(merged.map((e) => e.id)).toEqual(expect.arrayContaining(["new-1", "new-2"]));
    expect(merged.map((e) => e.id)).not.toContain("old-0");
    expect(merged.map((e) => e.id)).not.toContain("old-1");
    expect(merged.at(-1)?.id).toBe("new-2");
  });
});
