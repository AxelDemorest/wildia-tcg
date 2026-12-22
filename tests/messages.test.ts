import { describe, expect, it } from "vitest";
import type { DeleteAccountOutcome } from "@/lib/account/delete-account";
import type { OAuthErrorCode } from "@/lib/auth/oauth-error";
import type { BoosterField } from "@/lib/admin/booster-values";
import type { TeamRole } from "@/lib/auth/staff-session";
import type { OpenShopSlotOutcome } from "@/lib/boosters/open-shop-slot";
import type { ProfileActionState } from "@/server/actions/profile";
import type { SendSalonMessageOutcome } from "@/lib/chat/send";
import type { SubmitCardReportError } from "@/lib/cards/submit-card-report";
import { CARD_REPORT_REASONS } from "@/lib/cards/card-report";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

type ErrorCode = Extract<OpenShopSlotOutcome<unknown>, { ok: false }>["error"];

// A code added to the action's outcome fails typecheck here until it is listed.
const errorCodes: Record<ErrorCode, true> = {
  invalid: true,
  unauthenticated: true,
  rate_limited: true,
  insufficient_balance: true,
  slot_not_found: true,
  slot_exhausted: true,
  window_closed: true,
  booster_unavailable: true,
  daily_open_limit: true,
  failed: true,
};

type SalonSendErrorCode = Extract<SendSalonMessageOutcome<unknown>, { ok: false }>["error"];

// A code added to the outcome of a salon message fails typecheck here until it is listed.
const salonSendErrorCodes: Record<SalonSendErrorCode, true> = {
  empty: true,
  too_long: true,
  invalid_chars: true,
  invalid: true,
  unauthenticated: true,
  rate_limited: true,
  failed: true,
};

function flatKeys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    flatKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe("Boosters messages", () => {
  it.each(
    Object.keys(errorCodes).flatMap((code) => [
      ["fr", code],
      ["en", code],
    ]),
  )("has a non-empty %s message for the error code %s", (locale, code) => {
    const messages = (locale === "fr" ? fr : en) as unknown as {
      Boosters: { error: Record<string, unknown> };
    };
    const message = messages.Boosters.error[code];
    expect(typeof message === "string" && message.trim().length > 0).toBe(true);
  });

  it("has the same keys in fr and en", () => {
    // The error.* keys are checked code by code above.
    const keys = (messages: unknown) =>
      flatKeys(messages).filter((key) => !key.startsWith("error."));
    expect(keys(en.Boosters).sort()).toEqual(keys(fr.Boosters).sort());
  });
});

describe("Admin messages", () => {
  it("has the same keys in fr and en", () => {
    expect((fr as Record<string, unknown>).Admin).toBeDefined();
    expect((en as Record<string, unknown>).Admin).toBeDefined();
    // The roles.* keys are checked role by role below.
    const keys = (messages: unknown) =>
      flatKeys((messages as Record<string, unknown>).Admin)
        .filter((key) => !key.startsWith("roles."))
        .sort();
    expect(keys(en)).toEqual(keys(fr));
    expect(keys(fr).length).toBeGreaterThan(0);
  });
});

// Contract: Admin.roles.<role> holds the label of each team role, in both files.
// A role added to TeamRole fails typecheck here until it is listed.
const teamRoles: Record<TeamRole, true> = { super_admin: true, moderator: true, viewer: true };

describe("Admin role labels", () => {
  it.each(
    Object.keys(teamRoles).flatMap((role) => [
      ["fr", role],
      ["en", role],
    ]),
  )("has a non-empty %s label for the team role %s", (locale, role) => {
    const messages = (locale === "fr" ? fr : en) as unknown as {
      Admin?: { roles?: Record<string, unknown> };
    };
    const label = messages.Admin?.roles?.[role];
    expect(typeof label === "string" && label.trim().length > 0).toBe(true);
  });
});

// Contract: Admin.home.roleHelp.<role> holds the help text of the role card, in both files.
describe("Admin home role help", () => {
  it.each(
    Object.keys(teamRoles).flatMap((role) => [
      ["fr", role],
      ["en", role],
    ]),
  )("has a non-empty %s help text for the team role %s", (locale, role) => {
    const messages = (locale === "fr" ? fr : en) as unknown as {
      Admin?: { home?: { roleHelp?: Record<string, unknown> } };
    };
    const help = messages.Admin?.home?.roleHelp?.[role];
    expect(typeof help === "string" && help.trim().length > 0).toBe(true);
  });
});

// A code added to OAUTH_ERRORS fails typecheck here until it is listed.
const oauthErrorCodes: Record<OAuthErrorCode, true> = {
  access_denied: true,
  email_unusable: true,
  account_refused: true,
  link_expired: true,
  failed: true,
};

describe("Auth oauth error messages", () => {
  it.each(
    Object.keys(oauthErrorCodes).flatMap((code) => [
      ["fr", code],
      ["en", code],
    ]),
  )("has a non-empty %s message for the OAuth error code %s", (locale, code) => {
    const messages = (locale === "fr" ? fr : en) as unknown as {
      Auth: { oauthError?: Record<string, unknown> };
    };
    const message = messages.Auth.oauthError?.[code];
    expect(typeof message === "string" && message.trim().length > 0).toBe(true);
  });

  // Decision 2: the messages are neutral, whichever provider the visitor used.
  it.each(
    Object.keys(oauthErrorCodes).flatMap((code) => [
      ["fr", code],
      ["en", code],
    ]),
  )("names no provider in the %s message for the OAuth error code %s", (locale, code) => {
    const messages = (locale === "fr" ? fr : en) as unknown as {
      Auth: { oauthError?: Record<string, unknown> };
    };
    const message = messages.Auth.oauthError?.[code];
    expect(message as string).not.toMatch(/google|discord/i);
  });
});

describe("Auth messages", () => {
  it("has the same keys in fr and en, none empty", () => {
    const auth = (messages: unknown) => (messages as Record<string, unknown>).Auth;
    expect(auth(fr)).toBeDefined();
    expect(auth(en)).toBeDefined();
    // The oauthError.* keys are checked code by code above.
    const keys = (messages: unknown) =>
      flatKeys(auth(messages))
        .filter((key) => !key.startsWith("oauthError."))
        .sort();
    expect(keys(en)).toEqual(keys(fr));
    expect(keys(fr).length).toBeGreaterThan(0);

    const read = (messages: unknown, key: string) =>
      key
        .split(".")
        .reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], auth(messages));
    for (const messages of [fr, en]) {
      const empty = keys(messages).filter((key) => {
        const value = read(messages, key);
        return typeof value !== "string" || value.trim().length === 0;
      });
      expect(empty).toEqual([]);
    }
  });
});

// Contract: Admin.settings.boosters.fields.<field> holds the history label and the restore text
// of each value of a booster, in both files; a rarity's chance is fields.rarity_weights.<rarity>.
// A field added to BoosterField fails typecheck here until listed.
const boosterFields: Record<BoosterField, true> = {
  cost_coins: true,
  slots: true,
  shop_weight: true,
  is_active: true,
  "rarity_weights.common": true,
  "rarity_weights.uncommon": true,
  "rarity_weights.rare": true,
  "rarity_weights.epic": true,
  "rarity_weights.legendary": true,
  "rarity_weights.mythic": true,
  "rarity_max.common": true,
  "rarity_max.uncommon": true,
  "rarity_max.rare": true,
  "rarity_max.epic": true,
  "rarity_max.legendary": true,
  "rarity_max.mythic": true,
};
function messageAt(messages: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>(
      (node, key) =>
        typeof node === "object" && node !== null
          ? (node as Record<string, unknown>)[key]
          : undefined,
      messages,
    );
}

describe("Admin booster history labels", () => {
  it.each(
    Object.keys(boosterFields).flatMap((field) =>
      ["historyLabel", "restoreText"].flatMap((kind) => [
        ["fr", field, kind],
        ["en", field, kind],
      ]),
    ),
  )("has a non-empty %s message for the booster field %s: %s", (locale, field, kind) => {
    const messages = locale === "fr" ? fr : en;
    const message = messageAt(messages, `Admin.settings.boosters.fields.${field}.${kind}`);
    expect(typeof message === "string" && message.trim().length > 0).toBe(true);
  });

  it.each(
    ["cost_coins", "slots", "shop_weight", "is_active"].flatMap((field) => [
      ["fr", field],
      ["en", field],
    ]),
  )("has a non-empty %s label for the booster field %s", (locale, field) => {
    const messages = locale === "fr" ? fr : en;
    const message = messageAt(messages, `Admin.settings.boosters.fields.${field}.label`);
    expect(typeof message === "string" && message.trim().length > 0).toBe(true);
  });
});

type DeletionErrorCode = Extract<DeleteAccountOutcome, { ok: false }>["error"];

// A code added to the deletion's outcome fails typecheck here until it is listed.
const deletionErrorCodes: Record<DeletionErrorCode, true> = {
  unauthenticated: true,
  confirmation_mismatch: true,
  last_super_admin: true,
  failed: true,
};

describe("AccountDeletion messages", () => {
  it.each(
    Object.keys(deletionErrorCodes).flatMap((code) => [
      ["fr", code],
      ["en", code],
    ]),
  )("has a non-empty %s message for the deletion error code %s", (locale, code) => {
    const message = messageAt(locale === "fr" ? fr : en, `AccountDeletion.error.${code}`);
    expect(typeof message === "string" && message.trim().length > 0).toBe(true);
  });

  it("has the same keys in fr and en, none empty", () => {
    const section = (messages: unknown) => (messages as Record<string, unknown>).AccountDeletion;
    expect(section(fr)).toBeDefined();
    expect(section(en)).toBeDefined();
    // The error.* keys are checked code by code above.
    const keys = (messages: unknown) =>
      flatKeys(section(messages))
        .filter((key) => !key.startsWith("error."))
        .sort();
    expect(keys(en)).toEqual(keys(fr));
    expect(keys(fr).length).toBeGreaterThan(0);
    for (const messages of [fr, en]) {
      const empty = keys(messages).filter((key) => {
        const value = messageAt(section(messages), key);
        return typeof value !== "string" || value.trim().length === 0;
      });
      expect(empty).toEqual([]);
    }
  });

  it("warns in French about the pièces, the classeur, the ouvertures, immediate and irreversible", () => {
    const warning = messageAt(fr, "AccountDeletion.warning");
    expect(warning).toEqual(expect.stringContaining("pièces"));
    expect(warning).toEqual(expect.stringContaining("classeur"));
    expect(warning).toEqual(expect.stringContaining("ouvertures"));
    expect(warning).toEqual(expect.stringContaining("immédiate et irréversible"));
  });

  it("warns in English about the coins, the binder, the openings, immediate and irreversible", () => {
    const warning = messageAt(en, "AccountDeletion.warning");
    expect(warning).toEqual(expect.stringContaining("coins"));
    expect(warning).toEqual(expect.stringContaining("binder"));
    expect(warning).toEqual(expect.stringContaining("openings"));
    expect(warning).toEqual(expect.stringContaining("immediate and irreversible"));
  });
});

describe("Referral messages", () => {
  it("has the same keys in fr and en, none empty", () => {
    const section = (messages: unknown) => (messages as Record<string, unknown>).Referral;
    expect(section(fr)).toBeDefined();
    expect(section(en)).toBeDefined();
    const keys = (messages: unknown) => flatKeys(section(messages)).sort();
    expect(keys(en)).toEqual(keys(fr));
    expect(keys(fr).length).toBeGreaterThan(0);
    for (const messages of [fr, en]) {
      const empty = keys(messages).filter((key) => {
        const value = messageAt(section(messages), key);
        return typeof value !== "string" || value.trim().length === 0;
      });
      expect(empty).toEqual([]);
    }
  });

  it("states the 100 and 150 advantage and the Filleul's first opening in French", () => {
    const advantage = String(messageAt(fr, "Referral.advantage")).toLowerCase();
    expect(advantage).toContain("100");
    expect(advantage).toContain("150");
    expect(advantage).toContain("première ouverture");
  });

  it("states the 100 and 150 advantage and the Filleul's first opening in English", () => {
    const advantage = String(messageAt(en, "Referral.advantage")).toLowerCase();
    expect(advantage).toContain("100");
    expect(advantage).toContain("150");
    expect(advantage).toContain("first opening");
  });

  it("labels the profile's Parrainage tab in English", () => {
    const label = messageAt(en, "Profile.hub.tabs.referral");
    expect(typeof label === "string" && label.trim().length > 0).toBe(true);
  });
});

describe("Referral rewards messages", () => {
  // The Parrain's two counters and the Filleul's two statuses (CYR-125).
  const keys = [
    "Referral.referrerPendingLabel",
    "Referral.referrerRewardedLabel",
    "Referral.refereeStatusPending",
    "Referral.refereeStatusSettled",
  ];

  it.each(keys)("%s differs between fr and en", (key) => {
    const french = messageAt(fr, key);
    const english = messageAt(en, key);
    expect(french).not.toEqual(english);
  });
});

describe("Legal messages", () => {
  it("has the same keys in fr and en, none empty (the failure message included)", () => {
    const section = (messages: unknown) => (messages as Record<string, unknown>).Legal;
    expect(section(fr)).toBeDefined();
    expect(section(en)).toBeDefined();
    const keys = (messages: unknown) => flatKeys(section(messages)).sort();
    expect(keys(en)).toEqual(keys(fr));
    expect(keys(fr).length).toBeGreaterThan(0);
    for (const messages of [fr, en]) {
      const empty = keys(messages).filter((key) => {
        const value = messageAt(section(messages), key);
        return typeof value !== "string" || value.trim().length === 0;
      });
      expect(empty).toEqual([]);
    }
  });
});

describe("Chat messages", () => {
  // The error.* keys, loginToWrite and title are checked one by one below: leaving them out here
  // means a removed key fails one test only.
  const checkedApart = (key: string) =>
    key.startsWith("error.") || key === "loginToWrite" || key === "title";

  it("has the same keys in fr and en, none empty", () => {
    const chat = (messages: unknown) => (messages as Record<string, unknown>).Chat;
    expect(chat(fr)).toBeDefined();
    expect(chat(en)).toBeDefined();
    const keys = (messages: unknown) =>
      flatKeys(chat(messages))
        .filter((key) => !checkedApart(key))
        .sort();
    expect(keys(en)).toEqual(keys(fr));
    expect(keys(fr).length).toBeGreaterThan(0);
    for (const messages of [fr, en]) {
      const empty = keys(messages).filter((key) => {
        const value = messageAt(chat(messages), key);
        return typeof value !== "string" || value.trim().length === 0;
      });
      expect(empty).toEqual([]);
    }
  });

  it.each(
    Object.keys(salonSendErrorCodes).flatMap((code) => [
      ["fr", code],
      ["en", code],
    ]),
  )("has a non-empty %s message for the salon send error %s", (locale, code) => {
    const messages = (locale === "fr" ? fr : en) as unknown as {
      Chat: { error?: Record<string, unknown> };
    };
    const message = messages.Chat.error?.[code];
    expect(typeof message === "string" && message.trim().length > 0).toBe(true);
  });

  it.each([["fr"], ["en"]])("has a non-empty %s loginToWrite invitation", (locale) => {
    const messages = (locale === "fr" ? fr : en) as unknown as { Chat: Record<string, unknown> };
    const text = messages.Chat.loginToWrite;
    expect(typeof text === "string" && text.trim().length > 0).toBe(true);
  });

  it("has a different title in fr and en", () => {
    const title = (messages: unknown) => (messages as { Chat: { title: string } }).Chat.title;
    expect(title(fr)).toBeTruthy();
    expect(title(en)).toBeTruthy();
    expect(title(fr)).not.toBe(title(en));
  });

  it.each(
    ["title", "quantity", "perHour"].flatMap((key) => [
      ["fr", key],
      ["en", key],
    ]),
  )("has a non-empty %s Chat.pull.%s message for the mythic pull announcement", (locale, key) => {
    const text = messageAt(locale === "fr" ? fr : en, `Chat.pull.${key}`);
    expect(typeof text === "string" && text.trim().length > 0).toBe(true);
  });

  it.each([["fr"], ["en"]])("has a %s Chat.pull.quantity that takes the count", (locale) => {
    const text = messageAt(locale === "fr" ? fr : en, "Chat.pull.quantity");
    expect(text).toContain("×{count}");
  });

  it.each([["fr"], ["en"]])("has a %s Chat.pull.title that takes the rarity", (locale) => {
    const text = messageAt(locale === "fr" ? fr : en, "Chat.pull.title");
    expect(text).toContain("{rarity}");
  });

  it.each([["fr"], ["en"]])('has a %s Chat.pull.perHour spelled "/ h" with a space', (locale) => {
    expect(messageAt(locale === "fr" ? fr : en, "Chat.pull.perHour")).toBe("/ h");
  });

  it("no longer holds the fake salon messages", () => {
    for (const messages of [fr, en]) {
      const keys = flatKeys((messages as Record<string, unknown>).Chat);
      expect(keys.filter((key) => /^(m\d_|pullUser|rarePull|perHour)/.test(key))).toEqual([]);
    }
  });
});

describe("NotFound messages", () => {
  it.each(
    ["title", "kicker", "heading", "body", "back"].flatMap((key) => [
      ["fr", key],
      ["en", key],
    ]),
  )("has a non-empty %s NotFound.%s message", (locale, key) => {
    const text = messageAt(locale === "fr" ? fr : en, `NotFound.${key}`);
    expect(typeof text === "string" && text.trim().length > 0).toBe(true);
  });
});

describe("Profile private page messages", () => {
  it.each(
    ["title", "body", "back"].flatMap((key) => [
      ["fr", key],
      ["en", key],
    ]),
  )("has a non-empty %s Profile.privatePage.%s message", (locale, key) => {
    const text = messageAt(locale === "fr" ? fr : en, `Profile.privatePage.${key}`);
    expect(typeof text === "string" && text.trim().length > 0).toBe(true);
  });
});

// Contract of CYR-121 (the pseudo is chosen, never derived from the e-mail): the sign-up field,
// its errors, the settings errors and the global banner that invites a signed-in player without
// a pseudo to choose one.
describe("Display name messages", () => {
  const keys = [
    "Auth.displayName",
    "Auth.errorDisplayNameInvalid",
    "Auth.errorDisplayNameReserved",
    "Auth.errorDisplayNameTaken",
    "Profile.pseudoBanner.title",
    "Profile.pseudoBanner.message",
    "Profile.pseudoBanner.cta",
  ];
  // Their non-empty check lives in "Profile settings error messages".
  const profileErrorKeys = [
    "Profile.error.display_name_taken",
    "Profile.error.display_name_reserved",
    "Profile.error.display_name_required",
  ];

  it.each(
    keys.flatMap((key) => [
      ["fr", key],
      ["en", key],
    ]),
  )("has a non-empty %s message for %s", (locale, key) => {
    const text = messageAt(locale === "fr" ? fr : en, key);
    expect(typeof text === "string" && text.trim().length > 0).toBe(true);
  });

  it.each([...keys, ...profileErrorKeys])(
    "has a %s message that differs between fr and en",
    (key) => {
      expect(messageAt(fr, key)).not.toBe(messageAt(en, key));
    },
  );
});

// Contract of CYR-124 (a Code de parrainage typed at sign-up): the field's label and hint, the
// message of the check-email screen and the one of the acceptance screen for a code that could not
// be applied. A key missing from both files fails too.
describe("Sign-up referral messages", () => {
  const keys = [
    "Auth.referralCode",
    "Auth.referralCodeHint",
    "Auth.referralNotApplied",
    "Auth.acceptance.referralNotApplied",
    "Auth.advantageCode",
    "Auth.advantageCodeHint",
    "Auth.advantageNotApplied",
    "Auth.acceptance.advantageNotApplied",
    "Auth.errorAdvantageInvalid",
  ];

  it.each(
    keys.flatMap((key) => [
      ["fr", key],
      ["en", key],
    ]),
  )("has a non-empty %s message for %s", (locale, key) => {
    const text = messageAt(locale === "fr" ? fr : en, key);
    expect(typeof text === "string" && text.trim().length > 0).toBe(true);
  });

  it.each(keys)("has a %s message that differs between fr and en", (key) => {
    const french = messageAt(fr, key);
    expect(typeof french).toBe("string");
    expect(french).not.toBe(messageAt(en, key));
  });
});

type ProfileErrorCode = NonNullable<ProfileActionState["message"]>;

// A code added to the profile settings action fails typecheck here until it is listed.
const profileErrorCodes: Record<ProfileErrorCode, true> = {
  invalid: true,
  display_name_taken: true,
  display_name_reserved: true,
  display_name_required: true,
  showcase_not_owned: true,
  showcase_failed: true,
  failed: true,
};

describe("Tutorial messages", () => {
  it("has the same keys in fr and en", () => {
    expect(flatKeys(en.Tutorial).sort()).toEqual(flatKeys(fr.Tutorial).sort());
  });

  it.each(
    ["launch", "skip", "next", "done", "progress"].flatMap((key) => [
      ["fr", key],
      ["en", key],
    ]),
  )("has a non-empty %s Tutorial.%s message", (locale, key) => {
    const text = messageAt(locale === "fr" ? fr : en, `Tutorial.${key}`);
    expect(typeof text === "string" && text.trim().length > 0).toBe(true);
  });
});

describe("Profile settings error messages", () => {
  it.each(
    Object.keys(profileErrorCodes).flatMap((code) => [
      ["fr", code],
      ["en", code],
    ]),
  )("has a non-empty %s message for the profile error code %s", (locale, code) => {
    const text = messageAt(locale === "fr" ? fr : en, `Profile.error.${code}`);
    expect(typeof text === "string" && text.trim().length > 0).toBe(true);
  });
});
