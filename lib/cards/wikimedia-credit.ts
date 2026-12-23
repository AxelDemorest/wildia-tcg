/** Longest photographer name stored for a Wikimedia Commons illustration. */
export const CARD_IMAGE_AUTHOR_MAX_LENGTH = 120;

/** Longest Commons file page URL stored on a card. */
export const CARD_IMAGE_SOURCE_URL_MAX_LENGTH = 2048;

/** Canonical licence URL shown next to a Wikimedia Commons photo. */
export const CC_BY_SA_4_URL = "https://creativecommons.org/licenses/by-sa/4.0/";

/** Pixabay home page linked from the default photo credit line. */
export const PIXABAY_HOME_URL = "https://pixabay.com/";

/** Pixabay Content License page for the given site locale. */
export function pixabayLicenseUrl(locale: string): string {
  return locale === "fr"
    ? "https://pixabay.com/fr/service/license-summary/"
    : "https://pixabay.com/service/license-summary/";
}

export type WikimediaCredit = {
  image_from_wikimedia: boolean;
  image_author: string | null;
  image_source_url: string | null;
};

/** True when the card should show the Wikimedia Commons credit line. */
export function cardShowsWikimediaCredit(
  card: WikimediaCredit,
): card is { image_from_wikimedia: true; image_author: string; image_source_url: string } {
  return (
    card.image_from_wikimedia &&
    typeof card.image_author === "string" &&
    card.image_author.trim() !== "" &&
    typeof card.image_source_url === "string" &&
    card.image_source_url.trim() !== ""
  );
}

/** Trims an author name; null when it is empty or longer than CARD_IMAGE_AUTHOR_MAX_LENGTH. */
export function parseCardImageAuthor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const author = value.trim();
  if (author === "") return null;
  if (Array.from(author).length > CARD_IMAGE_AUTHOR_MAX_LENGTH) return null;
  return author;
}

/** Normalises an https file page URL; null when it is missing or invalid. */
export function parseCardImageSourceUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (raw === "" || raw.length > CARD_IMAGE_SOURCE_URL_MAX_LENGTH) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  return parsed.toString();
}

export type PhotoCreditCard = WikimediaCredit & {
  image_path: string | null;
};

/** Default Pixabay credit when the card has art and is not credited to Wikimedia Commons. */
export function cardShowsPixabayPhotoCredit(card: PhotoCreditCard): boolean {
  return card.image_path != null && card.image_path !== "" && !cardShowsWikimediaCredit(card);
}