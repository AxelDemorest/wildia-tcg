/**
 * The profile created for a new account, from the provider's data (handle_new_user).
 * Runs against the local Supabase: npm run test:integration (see docs/testing.md).
 */
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { signUpLikeTheApp } from "./app-sign-up";
import {
  admin,
  balanceOf,
  cleanup,
  createPlayer,
  createProviderAccount,
  ledgerOf,
  SIGNUP_BONUS_COINS,
  SIGNUP_BONUS_LEDGER_ROW,
  uniqueName,
} from "./supabase";

afterAll(cleanup);

async function profileOf(id: string) {
  const { data, error } = await admin
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

describe("signup bonus", () => {
  it("credits 400 Pièces once at account creation", async () => {
    const player = await createPlayer();

    expect(await balanceOf(player.id)).toBe(SIGNUP_BONUS_COINS);
    expect(await ledgerOf(player.id, "signup_bonus")).toEqual([SIGNUP_BONUS_LEDGER_ROW]);
  });
});

describe("profile of a new account, from the provider's data", () => {
  it("falls back to full_name and avatar_url when the Google name and picture are blank", async () => {
    const url = "https://lh3.googleusercontent.com/a/ACg8ocLtest=s96-c";
    const name = uniqueName("Ada");
    const { id } = createProviderAccount("google", {
      name: "  ",
      full_name: name,
      picture: " ",
      avatar_url: url,
    });

    expect(await profileOf(id)).toEqual({ display_name: name, avatar_url: url });
  });

  it.each([
    ["google", { name: " ", full_name: "  " }],
    ["discord", { custom_claims: { global_name: " " }, full_name: "  " }],
  ] as const)(
    "leaves the display name null, never the e-mail's name part, when every %s name is blank",
    async (provider, claims) => {
      const { id } = createProviderAccount(provider, { ...claims });

      expect((await profileOf(id)).display_name).toBeNull();
    },
  );

  it.each(["google", "discord"] as const)(
    "creates the %s account with a null display name when the provider sent no name at all",
    async (provider) => {
      const { id } = createProviderAccount(provider, {});

      expect((await profileOf(id)).display_name).toBeNull();
    },
  );

  it("keeps the name and the picture of a Google account without the deprecated full_name and avatar_url", async () => {
    const picture = "https://lh3.googleusercontent.com/a/ACg8ocLstandard=s96-c";
    const name = uniqueName("Ada");
    const { id } = createProviderAccount("google", { name, picture });

    expect(await profileOf(id)).toEqual({ display_name: name, avatar_url: picture });
  });

  it("takes the Discord display name, never the username#0, and the Discord avatar", async () => {
    const picture = "https://cdn.discordapp.com/avatars/123456789012345678/abcdef0123456789.png";
    const globalName = uniqueName("Loutre");
    const { id } = createProviderAccount("discord", {
      custom_claims: { global_name: globalName },
      full_name: "loutre",
      name: "loutre#0",
      picture,
      avatar_url: picture,
    });

    expect(await profileOf(id)).toEqual({ display_name: globalName, avatar_url: picture });
  });

  it("falls back to the Discord username and drops Discord's generic avatar", async () => {
    const generic = "https://cdn.discordapp.com/embed/avatars/2.png";
    const username = uniqueName("loutre");
    const { id } = createProviderAccount("discord", {
      custom_claims: { global_name: "" },
      full_name: username,
      name: "loutre#0",
      picture: generic,
      avatar_url: generic,
    });

    expect(await profileOf(id)).toEqual({ display_name: username, avatar_url: null });
  });

  it("gives no avatar to an e-mail signup, whatever its metadata holds", async () => {
    const url = "https://example.test/me.png";
    const player = await createPlayer({ avatar_url: url, picture: url });

    expect((await profileOf(player.id)).avatar_url).toBeNull();
  });

  it("keeps a custom avatar when the Auth row is updated at a later sign-in", async () => {
    const custom = "https://example.test/custom-avatar.png";
    const pictureA = "https://lh3.googleusercontent.com/a/picture-a=s96-c";
    const pictureB = "https://lh3.googleusercontent.com/a/picture-b=s96-c";
    const { id } = createProviderAccount("google", {
      name: uniqueName("Ada"),
      full_name: uniqueName("Ada"),
      picture: pictureA,
      avatar_url: pictureA,
    });
    const { error } = await admin.from("profiles").update({ avatar_url: custom }).eq("id", id);
    if (error) throw error;

    const { error: updateError } = await admin.auth.admin.updateUserById(id, {
      user_metadata: { picture: pictureB, avatar_url: pictureB },
    });
    if (updateError) throw updateError;

    expect((await profileOf(id)).avatar_url).toBe(custom);
  });

  it("drops an avatar that is not an https URL", async () => {
    const picture = "http://lh3.googleusercontent.com/a/ACg8ocLtest=s96-c";
    const { id } = createProviderAccount("google", {
      name: uniqueName("Ada"),
      full_name: uniqueName("Ada"),
      picture,
      avatar_url: picture,
    });

    expect((await profileOf(id)).avatar_url).toBeNull();
  });

  it("stores the pseudo chosen at the e-mail sign-up as the display name", async () => {
    const name = uniqueName("Ada");

    const result = await signUpLikeTheApp({
      locale: "fr",
      email: `test-${randomUUID()}@example.test`,
      password: randomUUID(),
      displayName: name,
    });

    expect(result).toMatchObject({ ok: true, state: "check_email" });
    if (!result.ok || result.state !== "check_email") throw new Error("sign-up refused");
    expect((await profileOf(result.accountId)).display_name).toBe(name);
  });

  it.each([
    ["google", "name"],
    ["discord", "global_name"],
  ] as const)(
    "creates the %s account and its profile, with a null display name, when the name is already taken in another case",
    async (provider, field) => {
      const taken = uniqueName("Ada");
      await createPlayer({ display_name: taken });
      const claims =
        field === "name"
          ? { name: taken.toUpperCase() }
          : { custom_claims: { global_name: ` ${taken.toLowerCase()} ` } };

      const { id } = createProviderAccount(provider, claims);

      expect(await profileOf(id)).toEqual({ display_name: null, avatar_url: null });
    },
  );
});

describe("profile of a new account whose display name cannot be kept (fallback of handle_new_user)", () => {
  async function localeOf(id: string) {
    const { data, error } = await admin.from("profiles").select("locale").eq("id", id).single();
    if (error) throw error;
    return data.locale;
  }

  it.each([
    [
      "google",
      "https://lh3.googleusercontent.com/a/ACg8ocLtaken=s96-c",
      (taken: string, picture: string) => ({ name: taken.toUpperCase(), picture }),
    ],
    [
      "discord",
      "https://cdn.discordapp.com/avatars/123456789012345678/0123456789abcdef.png",
      (taken: string, picture: string) => ({
        custom_claims: { global_name: ` ${taken.toLowerCase()} ` },
        picture,
      }),
    ],
  ] as const)(
    "keeps the %s picture when the name is already taken and the display name falls back to null",
    async (provider, picture, claims) => {
      const taken = uniqueName("Ada");
      await createPlayer({ display_name: taken });

      const { id } = createProviderAccount(provider, claims(taken, picture));

      expect(await profileOf(id)).toEqual({ display_name: null, avatar_url: picture });
    },
  );

  it("keeps the locale en of an e-mail sign-up whose pseudo is already taken, with a null display name", async () => {
    const taken = uniqueName("Ada");
    await createPlayer({ display_name: taken });

    const player = await createPlayer({ display_name: taken.toUpperCase(), locale: "en" });

    expect((await profileOf(player.id)).display_name).toBeNull();
    expect(await localeOf(player.id)).toBe("en");
  });

  it.each(["Joueur", "  PLAYER "])(
    "keeps the locale en of an e-mail sign-up whose pseudo is the reserved name %j, with a null display name",
    async (reserved) => {
      const player = await createPlayer({ display_name: reserved, locale: "en" });

      expect((await profileOf(player.id)).display_name).toBeNull();
      expect(await localeOf(player.id)).toBe("en");
    },
  );
});
