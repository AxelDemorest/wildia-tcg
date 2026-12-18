import { describe, expect, it, vi } from "vitest";
import { runEmailSignUp } from "@/lib/auth/email-sign-up";

// The contract under test:
//   runEmailSignUp({ locale, returnTo, email, password, displayName, acceptTerms }, deps)
//     acceptTerms is the box's value: "on" when ticked, null otherwise.
//     referralCode (optional) is the code as typed; `signUp` gets it trimmed and upper-cased, and gets none
//     for an empty or blank one;
//     -> { ok: true, state: "check_email", accountId, referralNotApplied?: true }
//     referralNotApplied is there when a code was typed that no account holds, new account or
//     masked answer alike, and only then: it comes from a check of the code alone, never from
//     whether a Parrainage was made.
//      | { ok: false, error: "terms_required" | "rate_limited" | "failed" | "display_name_invalid"
//          | "display_name_reserved" | "display_name_taken" | <Supabase's message, shown as is> }
//     "terms_required" comes first: no limit is asked, nothing is deleted, signed up nor mailed.
//      | { ok: true, state: "signed_in", returnTo }   (Supabase answered with a session)
// deps is an object of named dependencies:
//   checkRateLimit(): true when the visitor's IP may try another auth attempt;
//   checkAddressRateLimit(address): true when this normalized address (trimmed, lower case) may
//     sign up again (1 per 60 s), asked after the origin check;
//   getOrigin(): the public origin of the site, or null when the request does not tell it;
//   isDisplayNameTaken(displayName, address): true when another account already holds that
//     display name (case-insensitive, ignoring the unconfirmed account of the same address); asked
//     with the trimmed display name and the normalized address, after the origin check and before
//     the address limit; throws when the check fails;
//   deleteUnconfirmedAccount(email): Promise<void>, deletes the unconfirmed account holding the
//     address; asked after the limits and before signUp, throws when the deletion fails;
//   logError(error): receives what must not be shown to the visitor;
//   isReferralCodeKnown(code): true when the (normalized) Code de parrainage belongs to an account;
//     asked after the IP limit, only for a code that is not empty once trimmed; throws when the
//     check fails (logged, never fails the sign-up);
//   signUp({ email, password, emailRedirectTo, locale, displayName, referralCode? }): auth-js's `{ data: { user, session }, error }`;
//   recordAcceptance(userId): Promise<void>, records the current CGU and privacy version of the
//     account Supabase just created; not asked for the masked answer to a confirmed address;
//     when it throws, the error goes to logError and the answer is unchanged.

const ORIGIN = "https://tcg.example";
const form = {
  locale: "fr",
  returnTo: "/fr/collection",
  email: "lea@x.test",
  password: "secret-pw1",
  displayName: "Léa la loutre",
  acceptTerms: "on" as string | null,
};

type SignUpArgs = {
  email: string;
  password: string;
  emailRedirectTo: string;
  locale: string;
  displayName: string;
  referralCode?: string;
  advantageCode?: string;
};
type SignUpReply = {
  data: { user: { id: string; identities: unknown[] } | null; session: unknown };
  error: { message: string } | null;
};

function deps() {
  return {
    checkRateLimit: vi.fn(async () => true),
    checkAddressRateLimit: vi.fn<(address: string) => Promise<boolean>>(async () => true),
    getOrigin: vi.fn(async () => ORIGIN as string | null),
    isDisplayNameTaken: vi.fn<(displayName: string, address: string) => Promise<boolean>>(
      async () => false,
    ),
    deleteUnconfirmedAccount: vi.fn<(email: string) => Promise<void>>(async () => {}),
    isReferralCodeKnown: vi.fn<(code: string) => Promise<boolean>>(async () => true),
    isAdvantageCodeClaimable: vi.fn<(code: string) => Promise<boolean>>(async () => true),
    logError: vi.fn<(error: unknown) => void>(() => {}),
    recordAcceptance: vi.fn<(userId: string) => Promise<void>>(async () => {}),
    signUp: vi.fn<(args: SignUpArgs) => Promise<SignUpReply>>(async () => ({
      data: { user: { id: "new-account", identities: [{ provider: "email" }] }, session: null },
      error: null,
    })),
  };
}

describe("runEmailSignUp", () => {
  it("answers an already confirmed address exactly like a new one, with the masked user's id", async () => {
    const d = deps();
    // GoTrue's anti-enumeration answer: a masked user without identities, and no session.
    d.signUp.mockResolvedValue({
      data: { user: { id: "masked-account", identities: [] }, session: null },
      error: null,
    });

    const result = await runEmailSignUp(form, d);

    expect(result).toEqual({ ok: true, state: "check_email", accountId: "masked-account" });
  });

  it("answers failed and never calls Supabase when the request tells no host", async () => {
    const d = deps();
    d.getOrigin.mockResolvedValue(null);

    const result = await runEmailSignUp(form, d);

    expect(result).toEqual({ ok: false, error: "failed" });
    expect(d.signUp).not.toHaveBeenCalled();
    expect(d.deleteUnconfirmedAccount).not.toHaveBeenCalled();
    expect(d.checkAddressRateLimit).not.toHaveBeenCalled();
  });

  it("gives back Supabase's message, without check_email, when it refuses the sign-up", async () => {
    const d = deps();
    d.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: "Password should be at least 8 characters." },
    });

    const result = await runEmailSignUp(form, d);

    expect(result).toEqual({ ok: false, error: "Password should be at least 8 characters." });
  });

  it("sends the visitor to the sanitized returnTo when Supabase answers with a session (Confirm email off)", async () => {
    const d = deps();
    d.signUp.mockResolvedValue({
      data: { user: { id: "new-account", identities: [{ provider: "email" }] }, session: {} },
      error: null,
    });

    const result = await runEmailSignUp(form, d);

    expect(result).toEqual({ ok: true, state: "signed_in", returnTo: "/fr/collection" });
  });

  it("falls back to the locale's home for a forged returnTo when Supabase answers with a session", async () => {
    const d = deps();
    d.signUp.mockResolvedValue({
      data: { user: { id: "new-account", identities: [{ provider: "email" }] }, session: {} },
      error: null,
    });

    const result = await runEmailSignUp({ ...form, returnTo: "//evil.com" }, d);

    expect(result).toEqual({ ok: true, state: "signed_in", returnTo: "/fr" });
  });

  it("answers failed, logs the error and never signs up when the deletion throws", async () => {
    const d = deps();
    const failure = new Error("permission denied for function delete_unconfirmed_account");
    d.deleteUnconfirmedAccount.mockRejectedValue(failure);

    const result = await runEmailSignUp(form, d);

    expect(result).toEqual({ ok: false, error: "failed" });
    expect(d.logError).toHaveBeenCalledWith(failure);
    expect(d.signUp).not.toHaveBeenCalled();
  });

  it("answers rate_limited without deleting nor signing up when the address limit refuses", async () => {
    const d = deps();
    d.checkAddressRateLimit.mockResolvedValue(false);

    const result = await runEmailSignUp(form, d);

    expect(result).toEqual({ ok: false, error: "rate_limited" });
    expect(d.deleteUnconfirmedAccount).not.toHaveBeenCalled();
    expect(d.signUp).not.toHaveBeenCalled();
  });

  it("counts Lea@x and lea@x as one address: the limit receives the trimmed lower-case address", async () => {
    const d = deps();

    await runEmailSignUp({ ...form, email: "  Lea@X.test " }, d);

    expect(d.checkAddressRateLimit).toHaveBeenCalledTimes(1);
    expect(d.checkAddressRateLimit).toHaveBeenCalledWith("lea@x.test");
  });

  it("answers rate_limited and does nothing else when the IP limit refuses", async () => {
    const d = deps();
    d.checkRateLimit.mockResolvedValue(false);

    const result = await runEmailSignUp(form, d);

    expect(result).toEqual({ ok: false, error: "rate_limited" });
    expect(d.getOrigin).not.toHaveBeenCalled();
    expect(d.checkAddressRateLimit).not.toHaveBeenCalled();
    expect(d.deleteUnconfirmedAccount).not.toHaveBeenCalled();
    expect(d.signUp).not.toHaveBeenCalled();
  });

  it("does not check the code either when the IP limit refuses", async () => {
    const d = deps();
    d.checkRateLimit.mockResolvedValue(false);

    await runEmailSignUp({ ...form, referralCode: "ABCD2345" }, d);

    expect(d.isReferralCodeKnown).not.toHaveBeenCalled();
  });

  it("answers failed when Supabase returns neither an error, a session nor a user", async () => {
    const d = deps();
    d.signUp.mockResolvedValue({ data: { user: null, session: null }, error: null });

    const result = await runEmailSignUp(form, d);

    expect(result).toEqual({ ok: false, error: "failed" });
  });

  it("replaces a forged locale by the default one in the return URL and in the locale given to Supabase", async () => {
    const d = deps();

    await runEmailSignUp({ ...form, locale: "/evil.com", returnTo: "" }, d);

    expect(d.signUp).toHaveBeenCalledTimes(1);
    const [args] = d.signUp.mock.calls[0];
    expect(args.locale).toBe("fr");
    expect(args.emailRedirectTo.startsWith(`${ORIGIN}/fr/auth/confirm`)).toBe(true);
  });

  it.each([
    ["blank", "   ", "display_name_invalid"],
    ["41 characters long", "x".repeat(41), "display_name_invalid"],
    ["the reserved name joueur", "joueur", "display_name_reserved"],
    ["the reserved name PLAYER", "PLAYER", "display_name_reserved"],
    ["the reserved name Joueur with spaces around", "  Joueur ", "display_name_reserved"],
  ])(
    "refuses a display name that is %s before any check, limit, deletion or sign-up",
    async (_label, displayName, error) => {
      const d = deps();

      const result = await runEmailSignUp({ ...form, displayName }, d);

      expect(result).toEqual({ ok: false, error });
      expect(d.isDisplayNameTaken).not.toHaveBeenCalled();
      expect(d.checkAddressRateLimit).not.toHaveBeenCalled();
      expect(d.deleteUnconfirmedAccount).not.toHaveBeenCalled();
      expect(d.signUp).not.toHaveBeenCalled();
    },
  );

  it("accepts a display name of exactly 40 characters once trimmed", async () => {
    const d = deps();

    const result = await runEmailSignUp({ ...form, displayName: ` ${"x".repeat(40)} ` }, d);

    expect(result).toEqual({ ok: true, state: "check_email", accountId: "new-account" });
  });

  it("sends the trimmed display name to Supabase", async () => {
    const d = deps();

    await runEmailSignUp({ ...form, displayName: "  Léa la loutre  " }, d);

    expect(d.signUp).toHaveBeenCalledTimes(1);
    expect(d.signUp.mock.calls[0][0].displayName).toBe("Léa la loutre");
  });

  it("answers display_name_taken, without limit, deletion nor sign-up, when the display name is taken", async () => {
    const d = deps();
    d.isDisplayNameTaken.mockResolvedValue(true);

    const result = await runEmailSignUp(
      { ...form, email: "  Lea@X.test ", displayName: "  Léa la loutre " },
      d,
    );

    expect(result).toEqual({ ok: false, error: "display_name_taken" });
    expect(d.isDisplayNameTaken).toHaveBeenCalledTimes(1);
    expect(d.isDisplayNameTaken).toHaveBeenCalledWith("Léa la loutre", "lea@x.test");
    expect(d.checkAddressRateLimit).not.toHaveBeenCalled();
    expect(d.deleteUnconfirmedAccount).not.toHaveBeenCalled();
    expect(d.signUp).not.toHaveBeenCalled();
  });

  it("answers failed, logs the error and never signs up when the display name check throws", async () => {
    const d = deps();
    const failure = new Error("permission denied for function display_name_taken");
    d.isDisplayNameTaken.mockRejectedValue(failure);

    const result = await runEmailSignUp(form, d);

    expect(result).toEqual({ ok: false, error: "failed" });
    expect(d.logError).toHaveBeenCalledWith(failure);
    expect(d.checkAddressRateLimit).not.toHaveBeenCalled();
    expect(d.signUp).not.toHaveBeenCalled();
  });

  it("answers terms_required and does nothing else when the box is not ticked", async () => {
    const d = deps();

    const result = await runEmailSignUp({ ...form, acceptTerms: null }, d);

    expect(result).toEqual({ ok: false, error: "terms_required" });
    expect(d.checkAddressRateLimit).not.toHaveBeenCalled();
    expect(d.deleteUnconfirmedAccount).not.toHaveBeenCalled();
    expect(d.signUp).not.toHaveBeenCalled();
    expect(d.recordAcceptance).not.toHaveBeenCalled();
  });

  it("records the acceptance once with the new account's id when Supabase answers with a session", async () => {
    const d = deps();
    d.signUp.mockResolvedValue({
      data: { user: { id: "new-account", identities: [{ provider: "email" }] }, session: {} },
      error: null,
    });

    await runEmailSignUp(form, d);

    expect(d.recordAcceptance).toHaveBeenCalledTimes(1);
    expect(d.recordAcceptance.mock.calls[0][0]).toBe("new-account");
  });

  it("records no acceptance for the masked answer to an already confirmed address", async () => {
    const d = deps();
    d.signUp.mockResolvedValue({
      data: { user: { id: "masked-account", identities: [] }, session: null },
      error: null,
    });

    await runEmailSignUp(form, d);

    expect(d.recordAcceptance).not.toHaveBeenCalled();
  });

  it("logs the error and still answers check_email when the recording throws", async () => {
    const d = deps();
    const failure = new Error("permission denied for table legal_acceptances");
    d.recordAcceptance.mockRejectedValue(failure);

    const result = await runEmailSignUp(form, d);

    expect(result).toEqual({ ok: true, state: "check_email", accountId: "new-account" });
    expect(d.logError).toHaveBeenCalledWith(failure);
  });

  it("gives signUp the normalized code: trimmed and upper-cased", async () => {
    const d = deps();

    await runEmailSignUp({ ...form, referralCode: "  abcd2345 " }, d);

    expect(d.signUp).toHaveBeenCalledTimes(1);
    expect(d.signUp.mock.calls[0][0].referralCode).toBe("ABCD2345");
  });

  it("checks the normalized code once, and answers without the flag when an account holds it", async () => {
    const d = deps();
    d.isReferralCodeKnown.mockResolvedValue(true);

    const result = await runEmailSignUp({ ...form, referralCode: "  abcd2345 " }, d);

    expect(d.isReferralCodeKnown).toHaveBeenCalledTimes(1);
    expect(d.isReferralCodeKnown).toHaveBeenCalledWith("ABCD2345");
    expect(result).toEqual({ ok: true, state: "check_email", accountId: "new-account" });
  });

  it("flags referralNotApplied on the answer for a code no account holds, and still signs up", async () => {
    const d = deps();
    d.isReferralCodeKnown.mockResolvedValue(false);

    const result = await runEmailSignUp({ ...form, referralCode: "ZZZZZZZZ" }, d);

    expect(result).toEqual({
      ok: true,
      state: "check_email",
      accountId: "new-account",
      referralNotApplied: true,
    });
    expect(d.signUp).toHaveBeenCalledTimes(1);
  });

  it("gives the masked answer to an already confirmed address the same flag as a new account for an unknown code", async () => {
    const d = deps();
    d.isReferralCodeKnown.mockResolvedValue(false);
    d.signUp.mockResolvedValue({
      data: { user: { id: "masked-account", identities: [] }, session: null },
      error: null,
    });

    const result = await runEmailSignUp({ ...form, referralCode: "ZZZZZZZZ" }, d);

    expect(result).toEqual({
      ok: true,
      state: "check_email",
      accountId: "masked-account",
      referralNotApplied: true,
    });
  });

  it.each([
    ["an empty code", ""],
    ["a blank code", "   "],
  ])(
    "checks nothing, flags nothing and sends no code to signUp for %s",
    async (_label, referralCode) => {
      const d = deps();

      const result = await runEmailSignUp({ ...form, referralCode }, d);

      expect(d.isReferralCodeKnown).not.toHaveBeenCalled();
      expect(result).toEqual({ ok: true, state: "check_email", accountId: "new-account" });
      expect(d.signUp).toHaveBeenCalledTimes(1);
      expect(d.signUp.mock.calls[0][0].referralCode ?? null).toBeNull();
    },
  );

  it("logs the error, answers check_email without the flag and still signs up with the code when the code check throws", async () => {
    const d = deps();
    const failure = new Error("permission denied for function referral_code_known");
    d.isReferralCodeKnown.mockRejectedValue(failure);

    const result = await runEmailSignUp({ ...form, referralCode: "abcd2345" }, d);

    expect(d.logError).toHaveBeenCalledWith(failure);
    expect(result).toEqual({ ok: true, state: "check_email", accountId: "new-account" });
    expect(d.signUp).toHaveBeenCalledTimes(1);
    expect(d.signUp.mock.calls[0][0].referralCode).toBe("ABCD2345");
  });

  it("sends a claimable Code avantage, normalized, and does not flag it", async () => {
    const d = deps();

    const result = await runEmailSignUp({ ...form, advantageCode: "  lancement " }, d);

    expect(d.isAdvantageCodeClaimable).toHaveBeenCalledWith("LANCEMENT");
    expect(d.signUp.mock.calls[0][0].advantageCode).toBe("LANCEMENT");
    expect(result).toEqual({ ok: true, state: "check_email", accountId: "new-account" });
  });

  it("flags a Code avantage that cannot be activated, and does not send it", async () => {
    const d = deps();
    d.isAdvantageCodeClaimable.mockResolvedValue(false);

    const result = await runEmailSignUp({ ...form, advantageCode: "LANCEMENT" }, d);

    expect(result).toEqual({
      ok: true,
      state: "check_email",
      accountId: "new-account",
      advantageNotApplied: true,
    });
    expect(d.signUp.mock.calls[0][0].advantageCode ?? null).toBeNull();
  });

  it("flags a Code avantage that is not a code's shape, without asking the database", async () => {
    const d = deps();

    const result = await runEmailSignUp({ ...form, advantageCode: "??" }, d);

    expect(d.isAdvantageCodeClaimable).not.toHaveBeenCalled();
    expect(result).toMatchObject({ advantageNotApplied: true });
    expect(d.signUp.mock.calls[0][0].advantageCode ?? null).toBeNull();
  });
});
