import { describe, expect, it } from "vitest";
import {
  CARD_IMAGE_AUTHOR_MAX_LENGTH,
  CARD_IMAGE_SOURCE_URL_MAX_LENGTH,
  cardShowsPixabayPhotoCredit,
  cardShowsWikimediaCredit,
  parseCardImageAuthor,
  parseCardImageSourceUrl,
  pixabayLicenseUrl,
} from "@/lib/cards/wikimedia-credit";

const commonsUrl = "https://commons.wikimedia.org/wiki/File:Cheetah.jpg";

describe("cardShowsWikimediaCredit", () => {
  it("shows the credit when Commons is checked, with an author and a source url", () => {
    expect(
      cardShowsWikimediaCredit({
        image_from_wikimedia: true,
        image_author: "Jane Doe",
        image_source_url: commonsUrl,
      }),
    ).toBe(true);
    expect(
      cardShowsWikimediaCredit({
        image_from_wikimedia: false,
        image_author: "Jane Doe",
        image_source_url: commonsUrl,
      }),
    ).toBe(false);
    expect(
      cardShowsWikimediaCredit({
        image_from_wikimedia: true,
        image_author: null,
        image_source_url: commonsUrl,
      }),
    ).toBe(false);
    expect(
      cardShowsWikimediaCredit({
        image_from_wikimedia: true,
        image_author: "Jane",
        image_source_url: null,
      }),
    ).toBe(false);
  });
});

describe("parseCardImageAuthor", () => {
  it("trims a name and refuses an empty or too long one", () => {
    expect(parseCardImageAuthor("  Jane Doe  ")).toBe("Jane Doe");
    expect(parseCardImageAuthor("   ")).toBeNull();
    expect(parseCardImageAuthor("a".repeat(CARD_IMAGE_AUTHOR_MAX_LENGTH + 1))).toBeNull();
  });
});

describe("cardShowsPixabayPhotoCredit", () => {
  it("shows Pixabay when there is art and Commons is not credited", () => {
    expect(
      cardShowsPixabayPhotoCredit({
        image_path: "cards/lynx.webp",
        image_from_wikimedia: false,
        image_author: null,
        image_source_url: null,
      }),
    ).toBe(true);
    expect(
      cardShowsPixabayPhotoCredit({
        image_path: null,
        image_from_wikimedia: false,
        image_author: null,
        image_source_url: null,
      }),
    ).toBe(false);
    expect(
      cardShowsPixabayPhotoCredit({
        image_path: "cards/lynx.webp",
        image_from_wikimedia: true,
        image_author: "Jane",
        image_source_url: commonsUrl,
      }),
    ).toBe(false);
  });
});

describe("pixabayLicenseUrl", () => {
  it("picks the French summary page for fr and the English one otherwise", () => {
    expect(pixabayLicenseUrl("fr")).toContain("/fr/");
    expect(pixabayLicenseUrl("en")).not.toContain("/fr/");
  });
});

describe("parseCardImageSourceUrl", () => {
  it("keeps an https url and refuses http, empty, or too long values", () => {
    expect(parseCardImageSourceUrl(`  ${commonsUrl}  `)).toBe(commonsUrl);
    expect(parseCardImageSourceUrl("http://commons.wikimedia.org/x")).toBeNull();
    expect(parseCardImageSourceUrl("   ")).toBeNull();
    expect(parseCardImageSourceUrl("not-a-url")).toBeNull();
    expect(parseCardImageSourceUrl(`https://x.test/${"a".repeat(CARD_IMAGE_SOURCE_URL_MAX_LENGTH)}`)).toBeNull();
  });
});