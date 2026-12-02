import { describe, expect, it } from "vitest";
import {
  buildCarouselColumns,
  buildInfiniteColumnDeck,
  rotate,
  shuffle,
} from "@/lib/coming-soon/column-deck";

describe("shuffle", () => {
  it("returns a permutation and leaves the input untouched", () => {
    const input = ["a", "b", "c", "d"];
    const result = shuffle(input, () => 0);
    expect(result).toEqual(["b", "c", "d", "a"]);
    expect(input).toEqual(["a", "b", "c", "d"]);
  });

  it("keeps a single item and an empty list", () => {
    expect(shuffle(["only"])).toEqual(["only"]);
    expect(shuffle([])).toEqual([]);
  });
});

describe("rotate", () => {
  it("moves the front of the list to the back", () => {
    expect(rotate(["a", "b", "c", "d"], 2)).toEqual(["c", "d", "a", "b"]);
  });

  it("wraps a negative or oversized offset", () => {
    expect(rotate(["a", "b", "c"], -1)).toEqual(["c", "a", "b"]);
    expect(rotate(["a", "b", "c"], 3)).toEqual(["a", "b", "c"]);
  });

  it("returns an empty list for an empty list", () => {
    expect(rotate([], 4)).toEqual([]);
  });
});

describe("buildInfiniteColumnDeck", () => {
  it("returns nothing without cards or when no item is asked for", () => {
    expect(buildInfiniteColumnDeck([], 8)).toEqual([]);
    expect(buildInfiniteColumnDeck(["a"], 0)).toEqual([]);
  });

  it("repeats fresh shuffles until it reaches minItems, and no further", () => {
    expect(buildInfiniteColumnDeck(["a", "b", "c"], 5, () => 0)).toEqual(["b", "c", "a", "b", "c"]);
  });

  it("cuts a catalogue that is already longer than the column", () => {
    const deck = buildInfiniteColumnDeck(["a", "b", "c", "d"], 2, () => 0);
    expect(deck).toHaveLength(2);
    expect(deck.every((item) => ["a", "b", "c", "d"].includes(item))).toBe(true);
  });
});

describe("buildCarouselColumns", () => {
  it("returns nothing for an empty catalogue", () => {
    expect(buildCarouselColumns([])).toEqual([]);
  });

  it("builds one phased deck per column from the same species", () => {
    const columns = buildCarouselColumns([1, 2, 3, 4], 2, 4, () => 0, [0, 0.5]);
    expect(columns).toEqual([
      [2, 3, 4, 1],
      [4, 1, 2, 3],
    ]);
  });
});
