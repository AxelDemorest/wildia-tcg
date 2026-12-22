import { describe, expect, it } from "vitest";
import {
  BIO_MAX,
  DISPLAY_NAME_MAX,
  displayNameSchema,
  isDisplayNameCleared,
  parseProfileForm,
} from "@/lib/profiles/profile-form";

const CARD_A = "0b3a6f1e-2c4d-4e5f-8a9b-1c2d3e4f5a6b";
const CARD_B = "1b4b7f2e-3d5e-4f6a-9b0c-2d3e4f5a6b7c";

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

function emptyShowcaseFields(): Record<string, string> {
  return Object.fromEntries(
    Array.from({ length: 6 }, (_, index) => [`showcaseSlot${index + 1}`, ""]),
  );
}

describe("parseProfileForm", () => {
  it("reads a filled form with showcase slots", () => {
    expect(
      parseProfileForm(
        form({
          displayName: "Nohan",
          bio: "Fan de loutres",
          isPublic: "true",
          ...emptyShowcaseFields(),
          showcaseSlot1: CARD_A,
          showcaseSlot3: CARD_B,
        }),
      ),
    ).toEqual({
      displayName: "Nohan",
      bio: "Fan de loutres",
      isPublic: true,
      muteAmbiance: false,
      showcaseSlots: [CARD_A, null, CARD_B, null, null, null],
    });
  });

  it("reads muteAmbiance only when the checkbox is true", () => {
    expect(
      parseProfileForm(
        form({
          displayName: "Nohan",
          muteAmbiance: "true",
          ...emptyShowcaseFields(),
        }),
      )?.muteAmbiance,
    ).toBe(true);
    expect(
      parseProfileForm(
        form({
          displayName: "Nohan",
          muteAmbiance: "false",
          ...emptyShowcaseFields(),
        }),
      )?.muteAmbiance,
    ).toBe(false);
  });

  it("turns blank or missing fields into null, and anything but true into private", () => {
    expect(
      parseProfileForm(
        form({
          displayName: "   ",
          bio: "",
          ...emptyShowcaseFields(),
        }),
      ),
    ).toEqual({
      displayName: null,
      bio: null,
      isPublic: false,
      muteAmbiance: false,
      showcaseSlots: Array.from({ length: 6 }, () => null),
    });
  });

  it("trims the display name and the bio before checking their length", () => {
    const name = "x".repeat(DISPLAY_NAME_MAX);
    expect(
      parseProfileForm(form({ displayName: `  ${name}  `, ...emptyShowcaseFields() }))?.displayName,
    ).toBe(name);
  });

  it("refuses a display name or a bio over the limit", () => {
    expect(
      parseProfileForm(
        form({ displayName: "x".repeat(DISPLAY_NAME_MAX + 1), ...emptyShowcaseFields() }),
      ),
    ).toBeNull();
    expect(
      parseProfileForm(form({ bio: "x".repeat(BIO_MAX + 1), ...emptyShowcaseFields() })),
    ).toBeNull();
  });

  it("refuses an invalid showcase card id or duplicate slots", () => {
    expect(
      parseProfileForm(
        form({
          ...emptyShowcaseFields(),
          showcaseSlot2: "not-a-uuid",
        }),
      ),
    ).toBeNull();
    expect(
      parseProfileForm(
        form({
          ...emptyShowcaseFields(),
          showcaseSlot1: CARD_A,
          showcaseSlot6: CARD_A,
        }),
      ),
    ).toBeNull();
  });
});

// The contract: `displayNameSchema` (exported by lib/profiles/profile-form.ts) is the one rule of
// a chosen display name, shared by the sign-up and the settings: trimmed, 1 to 40 characters,
// and neither "Joueur" nor "Player" whatever the case.
describe("displayNameSchema", () => {
  it("trims a valid display name", () => {
    expect(displayNameSchema.parse("  Léa la loutre ")).toBe("Léa la loutre");
  });

  it.each([
    ["blank", "   "],
    ["41 characters long", "x".repeat(DISPLAY_NAME_MAX + 1)],
    ["Joueur", "Joueur"],
    ["joueur in lower case", "joueur"],
    ["PLAYER in upper case", "PLAYER"],
    ["Player with spaces around", "  Player  "],
  ])("refuses a display name that is %s", (_label, name) => {
    expect(displayNameSchema.safeParse(name).success).toBe(false);
  });

  it("accepts a name that only contains a reserved name", () => {
    expect(displayNameSchema.safeParse("Joueur 2").success).toBe(true);
    expect(displayNameSchema.safeParse("Player One").success).toBe(true);
  });
});

describe("parseProfileForm with a reserved display name", () => {
  it.each(["Joueur", "player", " PLAYER "])("refuses %j", (name) => {
    expect(parseProfileForm(form({ displayName: name, ...emptyShowcaseFields() }))).toBeNull();
  });
});

// The contract (CYR-121, no clearing): `isDisplayNameCleared(submitted, current)` is true when the
// profile already has a pseudo and the submitted field is empty, blank or missing. The settings
// action refuses it with `display_name_required`.
describe("isDisplayNameCleared", () => {
  it.each(["", "   ", null, undefined])(
    "is true when the field is %j and the profile has a pseudo",
    (submitted) => {
      expect(isDisplayNameCleared(submitted, "Nohan")).toBe(true);
    },
  );

  it.each(["", "   ", null, undefined])(
    "is false when the field is %j and the profile has no pseudo",
    (submitted) => {
      expect(isDisplayNameCleared(submitted, null)).toBe(false);
    },
  );

  it("is false when the profile has a pseudo and the field holds a name, the same or another", () => {
    expect(isDisplayNameCleared("Nohan", "Nohan")).toBe(false);
    expect(isDisplayNameCleared(" Léa ", "Nohan")).toBe(false);
  });

  it("is false when the profile has no pseudo and the field holds one", () => {
    expect(isDisplayNameCleared("Léa", null)).toBe(false);
  });
});
