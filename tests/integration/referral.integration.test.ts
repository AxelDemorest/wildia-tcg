/**
 * The Parrainage (CYR-124): the link between a Filleul and the Parrain whose Code de parrainage
 * they typed at sign-up. It is made by the new-user trigger (e-mail sign-up: the code travels in
 * the sign-up metadata `referral_code`) or by `attach_referral` (OAuth: the callback attaches it
 * once the account exists), never twice for one account, never for an account's own code, and pays
 * no coin. The table is reachable by the service role only. Deleting an account is in
 * delete-account.integration.test.ts, the identity takeover in
 * oauth-identity-guard.integration.test.ts.
 * Runs against the local Supabase: npm run test:integration (see docs/testing.md).
 */
import { afterAll, describe, expect, it } from "vitest";
import {
  admin,
  cleanup,
  createPlayer,
  ledgerOf,
  SIGNUP_BONUS_LEDGER_ROW,
  referralCodeOf,
  signUpPublicly,
  sql,
  visitor,
} from "./supabase";

afterAll(cleanup);

type ReferralRow = {
  id: string;
  referee_id: string;
  referrer_id: string | null;
  rewarded_at: string | null;
};

/** The Parrainages of a Filleul, read with the service role. */
async function referralsOf(refereeId: string): Promise<ReferralRow[]> {
  const { data, error } = await admin
    .from("referrals")
    .select("id, referee_id, referrer_id, rewarded_at")
    .eq("referee_id", refereeId);
  if (error) throw error;
  return data;
}

async function codeOf(userId: string): Promise<string> {
  const code = await referralCodeOf(userId);
  if (!code) throw new Error("no Code de parrainage");
  return code;
}

describe("the Parrainage made by the new-user trigger", () => {
  // Would catch: a trigger that links an unknown code, pays coins, links twice, or refuses the
  // sign-up for a code it does not know.
  it.each([
    ["a player's code", (referrerCode: string) => referrerCode, "linked"],
    ["an unknown code", () => "ZZZZZZZZ", "none"],
    ["an empty code", () => "", "none"],
    ["a code that is not a string", () => 12345678, "none"],
  ] as const)("with %s in the sign-up metadata", async (_label, metadataFor, outcome) => {
    const referrer = await createPlayer();
    const account = await signUpPublicly({
      data: { referral_code: metadataFor(await codeOf(referrer.id)) },
    });

    // The account and its profile are there whatever the code.
    const profile = await admin.from("profiles").select("id").eq("id", account.id);
    expect(profile.error).toBeNull();
    expect(profile.data).toEqual([{ id: account.id }]);

    const referrals = await referralsOf(account.id);
    if (outcome === "linked") {
      expect(referrals).toHaveLength(1);
      expect(referrals[0]).toMatchObject({
        referee_id: account.id,
        referrer_id: referrer.id,
        rewarded_at: null,
      });
    } else {
      expect(referrals).toEqual([]);
    }
    // No Parrainage reward at the link; signup bonus is still credited.
    expect(await ledgerOf(account.id, "referral_reward")).toEqual([]);
    expect(await ledgerOf(account.id, "signup_bonus")).toEqual([SIGNUP_BONUS_LEDGER_ROW]);
    expect(await ledgerOf(referrer.id, "referral_reward")).toEqual([]);
    expect(await ledgerOf(referrer.id, "signup_bonus")).toEqual([SIGNUP_BONUS_LEDGER_ROW]);
  });

  it("makes no Parrainage for an account that signs up without any code", async () => {
    const account = await signUpPublicly();

    expect(await referralsOf(account.id)).toEqual([]);
  });
});

describe("referrals access", () => {
  async function arrange() {
    const [referee, referrer, third] = await Promise.all([
      createPlayer(),
      createPlayer(),
      createPlayer(),
    ]);
    const made = await admin
      .from("referrals")
      .insert({ referee_id: referee.id, referrer_id: referrer.id });
    expect(made.error).toBeNull();
    const [row] = await referralsOf(referee.id);
    return { referee, referrer, third, row };
  }

  // Would catch: a grant or a policy that lets a client read or edit the Parrainages.
  it.each([
    ["a visitor", "select"],
    ["a visitor", "insert"],
    ["a visitor", "update"],
    ["a visitor", "delete"],
    ["the filleul", "select"],
    ["the filleul", "insert"],
    ["the filleul", "update"],
    ["the filleul", "delete"],
    ["the parrain", "select"],
    ["the parrain", "insert"],
    ["the parrain", "update"],
    ["the parrain", "delete"],
  ] as const)("%s cannot %s", async (who, operation) => {
    const { referee, referrer, third, row } = await arrange();
    const client = {
      "a visitor": visitor,
      "the filleul": referee.client,
      "the parrain": referrer.client,
    }[who];
    const table = () => client.from("referrals");

    const result = await {
      select: () => table().select("id"),
      insert: () => table().insert({ referee_id: third.id, referrer_id: referrer.id }),
      update: () => table().update({ referrer_id: third.id }).eq("id", row.id),
      delete: () => table().delete().eq("id", row.id),
    }[operation]();

    expect(result.error?.code).toBe("42501");
    expect(await referralsOf(referee.id)).toEqual([row]);
    expect(await referralsOf(third.id)).toEqual([]);
  });

  it("has row level security on and no policy", () => {
    const [row] = sql<{ rls: boolean; policies: number }>(
      `select c.relrowsecurity as rls,
              (select count(*)::int from pg_policies p
               where p.schemaname = 'public' and p.tablename = 'referrals') as policies
       from pg_class c
       where c.oid = 'public.referrals'::regclass`,
    );

    expect(row).toEqual({ rls: true, policies: 0 });
  });
});

describe("attach_referral (the OAuth path, service role)", () => {
  // Would catch: a function that raises for a code it cannot use (which would fail an OAuth
  // sign-in), that links an account to itself, or that moves an account to another Parrain.
  it.each([
    ["another player's code", "another", true],
    ["an unknown code", "unknown", false],
    ["the account's own code", "own", false],
  ] as const)("is applied or not as expected with %s", async (_label, which, applied) => {
    const referrer = await createPlayer();
    const referee = await createPlayer();
    const code = {
      another: () => codeOf(referrer.id),
      unknown: async () => "ZZZZZZZZ",
      own: () => codeOf(referee.id),
    }[which];

    const { data, error } = await admin.rpc("attach_referral", {
      p_user_id: referee.id,
      p_code: await code(),
    });

    expect(error).toBeNull();
    expect(data).toBe(applied);
    const referrals = await referralsOf(referee.id);
    if (applied) {
      expect(referrals).toHaveLength(1);
      expect(referrals[0]).toMatchObject({ referrer_id: referrer.id, rewarded_at: null });
    } else {
      expect(referrals).toEqual([]);
    }
    expect(await ledgerOf(referee.id, "referral_reward")).toEqual([]);
    expect(await ledgerOf(referee.id, "signup_bonus")).toEqual([SIGNUP_BONUS_LEDGER_ROW]);
    expect(await ledgerOf(referrer.id, "referral_reward")).toEqual([]);
    expect(await ledgerOf(referrer.id, "signup_bonus")).toEqual([SIGNUP_BONUS_LEDGER_ROW]);
  });

  it("does not apply another code to an account that is already a filleul, and leaves its Parrainage unchanged", async () => {
    const [first, second, referee] = await Promise.all([
      createPlayer(),
      createPlayer(),
      createPlayer(),
    ]);
    const made = await admin.rpc("attach_referral", {
      p_user_id: referee.id,
      p_code: await codeOf(first.id),
    });
    expect(made.error).toBeNull();
    expect(made.data).toBe(true);
    const before = await referralsOf(referee.id);
    expect(before).toHaveLength(1);

    const { data, error } = await admin.rpc("attach_referral", {
      p_user_id: referee.id,
      p_code: await codeOf(second.id),
    });

    expect(error).toBeNull();
    expect(data).toBe(false);
    expect(await referralsOf(referee.id)).toEqual(before);
    expect(before[0].referrer_id).toBe(first.id);
  });

  it("is refused to a visitor and to a signed-in player", async () => {
    const referrer = await createPlayer();
    const referee = await createPlayer();
    const args = { p_user_id: referee.id, p_code: await codeOf(referrer.id) };

    const asVisitor = await visitor.rpc("attach_referral", args);
    const asPlayer = await referee.client.rpc("attach_referral", args);

    expect(asVisitor.error?.code).toBe("42501");
    expect(asPlayer.error?.code).toBe("42501");
    expect(await referralsOf(referee.id)).toEqual([]);
  });

  it("lets the service role alone ask referral_code_known: true for a player's code, false for an unknown one", async () => {
    const player = await createPlayer();
    const code = await codeOf(player.id);

    const known = await admin.rpc("referral_code_known", { p_code: code });
    const unknown = await admin.rpc("referral_code_known", { p_code: "ZZZZZZZZ" });
    const asVisitor = await visitor.rpc("referral_code_known", { p_code: code });
    const asPlayer = await player.client.rpc("referral_code_known", { p_code: code });

    expect(known).toMatchObject({ error: null, data: true });
    expect(unknown).toMatchObject({ error: null, data: false });
    expect(asVisitor.error?.code).toBe("42501");
    expect(asPlayer.error?.code).toBe("42501");
  });
});
