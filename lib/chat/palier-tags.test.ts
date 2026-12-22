import { describe, expect, it } from "vitest";
import { attachPalierTags } from "@/lib/chat/palier-tags";
import type { SalonEntry } from "@/lib/chat/salon";

const text: SalonEntry = {
  id: "m1",
  kind: "text",
  authorId: "author-1",
  authorName: "Alice",
  authorAvatarUrl: null,
  body: "hello",
  createdAt: "2026-12-22T10:00:00+00:00",
};

describe("attachPalierTags", () => {
  it("puts the author's current tag on the entry", () => {
    expect(
      attachPalierTags([text], new Map([["author-1", "Naturaliste"]]))[0].authorPalierTag,
    ).toBe("Naturaliste");
  });

  it("leaves no tag when the author has none", () => {
    expect(attachPalierTags([text], new Map([["author-1", null]]))[0].authorPalierTag).toBeNull();
  });
});
