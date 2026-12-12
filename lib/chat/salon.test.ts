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

  it("answers null for a mythic_pull row, not shown until CYR-109", () => {
    const pull = { ...row, kind: "mythic_pull", body: null };

    expect(parseSalonEntry(pull, "fr")).toBeNull();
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
