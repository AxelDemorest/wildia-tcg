import { describe, expect, it } from "vitest";
import { cardPagePaths, catalogPagePaths } from "@/lib/cards/card-page-paths";

describe("cardPagePaths", () => {
  it("lists the card page of the slug in every locale, and nothing else", () => {
    expect([...cardPagePaths("lynx")].sort()).toEqual(["/en/cards/lynx", "/fr/cards/lynx"]);
  });
});

describe("catalogPagePaths", () => {
  it("lists the catalogue page in every locale", () => {
    expect([...catalogPagePaths()].sort()).toEqual(["/en/cards", "/fr/cards"]);
  });
});
