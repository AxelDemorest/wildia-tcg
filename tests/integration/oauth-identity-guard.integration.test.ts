/**
 * The identity guard on auth.identities: Supabase Auth never creates or links an OAuth identity
 * whose e-mail is unverified (R1), nor links one to an account whose `email` identity is neither
 * verified by its link nor on an account still unconfirmed (R2, relaxed by CYR-119).
 * The guard also covers updates: Supabase Auth rewrites `identity_data` at each repeated sign-in.
 * Supabase Auth creates the user and the identity in one transaction: a refusal leaves nothing.
 * Runs against the local Supabase: npm run test:integration (see docs/testing.md).
 */
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import {
  admin,
  cleanup,
  confirmWithoutClick,
  createProviderAccount,
  createPlayer,
  createSignedUpAccount,
  acceptedVersionOf,
  referralCodeOf,
  setAcceptedVersion,
  linkProviderIdentity,
  signUpPublicly,
  sql,
  updateProviderIdentity,
} from "./supabase";

afterAll(cleanup);

/** Gives `refereeId` a Parrainage to a new player, through the attach function (service role). */
async function referredByANewPlayer(refereeId: string): Promise<string> {
  const referrer = await createPlayer();
  const { data, error } = await admin.rpc("attach_referral", {
    p_user_id: refereeId,
    p_code: await referralCodeOf(referrer.id),
  });
  expect(error).toBeNull();
  expect(data).toBe(true);
  return referrer.id;
}

async function referralsOf(refereeId: string) {
  const { data, error } = await admin
    .from("referrals")
    .select("referrer_id")
    .eq("referee_id", refereeId);
  expect(error).toBeNull();
  return data;
}

function identitiesOf(userId: string): string[] {
  return sql<{ provider: string }>(
    `select provider from auth.identities where user_id = '${userId}' order by provider`,
  ).map((row) => row.provider);
}

describe("unverified OAuth identity (R1)", () => {
  it("refuses a new Discord account and leaves no user nor profile behind", async () => {
    // A unique name finds what the failed insert may have left behind.
    const marker = `guard-${randomUUID()}`;

    expect(() =>
      createProviderAccount("discord", {
        email_verified: false,
        full_name: marker,
        custom_claims: { global_name: marker },
      }),
    ).toThrow();

    expect(
      sql(`select id from auth.users where raw_user_meta_data ->> 'full_name' = '${marker}'`),
    ).toEqual([]);
    const { data, error } = await admin.from("profiles").select("id").eq("display_name", marker);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});

describe("OAuth identity on an account with a password (R2)", () => {
  it("refuses to link a verified Discord identity to an account confirmed without a click (Autoconfirm)", async () => {
    // "Confirm email" off: the sign-up confirms the account itself, and the e-mail identity's
    // own email_verified stays false. The visitor even claims email_verified in the metadata.
    const account = await signUpPublicly({ data: { email_verified: true } });
    confirmWithoutClick(account.id);

    expect(() => linkProviderIdentity(account.id, "discord")).toThrow();

    expect(identitiesOf(account.id)).toEqual(["email"]);
  });

  it("links a verified Google identity to an account confirmed by its link: two identities", async () => {
    const account = await createSignedUpAccount({ confirmed: true });

    linkProviderIdentity(account.id, "google");

    expect(identitiesOf(account.id)).toEqual(["email", "google"]);
    // The click is what marks the e-mail identity verified.
    const [identity] = sql<{ verified: string }>(
      `select identity_data ->> 'email_verified' as verified from auth.identities
       where user_id = '${account.id}' and provider = 'email'`,
    );
    expect(identity.verified).toBe("true");
  });

  it("lets a verified Google identity in on an account that was never confirmed (Supabase Auth then removes the e-mail identity and the password)", async () => {
    const account = await createSignedUpAccount({ confirmed: false });

    linkProviderIdentity(account.id, "google");

    expect(identitiesOf(account.id)).toEqual(["email", "google"]);
  });
});

describe("legal acceptance when a provider identity is linked to a password account", () => {
  // B2 (account never confirmed): the address may belong to someone else, who must accept anew.
  it("deletes the recorded acceptance when a Discord identity is linked to an unconfirmed account", async () => {
    const account = await createSignedUpAccount({ confirmed: false });
    await setAcceptedVersion(account.id, "2026-01-01");

    linkProviderIdentity(account.id, "discord");

    expect(identitiesOf(account.id)).toContain("discord");
    expect(await acceptedVersionOf(account.id)).toBeNull();
  });

  // Guards the condition: deleting without checking email_confirmed_at turns it red.
  it("keeps the recorded acceptance when a Google identity is linked to a confirmed account (B1)", async () => {
    const account = await createSignedUpAccount({ confirmed: true });
    await setAcceptedVersion(account.id, "2026-01-01");

    linkProviderIdentity(account.id, "google");

    expect(identitiesOf(account.id)).toContain("google");
    expect(await acceptedVersionOf(account.id)).toBe("2026-01-01");
  });
});

describe("Parrainage when a provider identity is linked to a password account", () => {
  // B2 (account never confirmed): the address may belong to someone else, who did not choose
  // the Parrain.
  it("forgets the Parrainage of an unconfirmed account when a Discord identity is linked to it", async () => {
    const account = await createSignedUpAccount({ confirmed: false });
    await referredByANewPlayer(account.id);
    expect(await referralsOf(account.id)).toHaveLength(1);

    linkProviderIdentity(account.id, "discord");

    expect(identitiesOf(account.id)).toContain("discord");
    expect(await referralsOf(account.id)).toEqual([]);
  });

  // Guards the condition: deleting without checking email_confirmed_at turns it red.
  it("keeps the Parrainage of a confirmed account when a Google identity is linked to it (B1)", async () => {
    const account = await createSignedUpAccount({ confirmed: true });
    const referrerId = await referredByANewPlayer(account.id);

    linkProviderIdentity(account.id, "google");

    expect(identitiesOf(account.id)).toContain("google");
    expect(await referralsOf(account.id)).toEqual([{ referrer_id: referrerId }]);
  });
});

describe("verified OAuth identity on a social account", () => {
  it("links a verified Discord identity to an existing Google account: one account, two identities", () => {
    const { id } = createProviderAccount("google", { name: "Gina Google" });

    linkProviderIdentity(id, "discord");

    expect(identitiesOf(id)).toEqual(["discord", "google"]);
  });
});

describe("update of an OAuth identity", () => {
  function identityEmail(userId: string): string {
    return sql<{ email: string }>(
      `select email from auth.identities where user_id = '${userId}' and provider = 'discord'`,
    )[0].email;
  }

  it("refuses to move an existing Discord identity to another e-mail that is unverified", () => {
    const { id, email } = createProviderAccount("discord", {});

    expect(() =>
      updateProviderIdentity(id, "discord", {
        email: `victim-${randomUUID()}@example.test`,
        email_verified: false,
      }),
    ).toThrow();

    expect(identityEmail(id)).toBe(email);
  });

  it("accepts an update that keeps the e-mail even when email_verified is false", () => {
    const { id, email } = createProviderAccount("discord", {});

    updateProviderIdentity(id, "discord", { email_verified: false, global_name: "Renamed" });

    expect(identityEmail(id)).toBe(email);
    const [row] = sql<{ name: string }>(
      `select identity_data ->> 'global_name' as name from auth.identities where user_id = '${id}'`,
    );
    expect(row.name).toBe("Renamed");
  });
});
