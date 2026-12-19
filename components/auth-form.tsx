"use client";

import { useActionState, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { AcceptTermsBox, useTermsBlocksSubmit } from "@/components/legal/accept-terms-box";
import { ResendConfirmationForm } from "@/components/resend-confirmation-form";
import type { AuthActionState } from "@/server/actions/auth";

type Props = {
  locale: string;
  mode: "login" | "signup";
  action: (locale: string, prev: AuthActionState, formData: FormData) => Promise<AuthActionState>;
  /** Where the action sends the user once signed in; the action sanitizes it again. */
  returnTo?: string;
  /** The Code de parrainage typed on the sign-up, as typed; the action normalizes it. */
  referralCode?: string;
  /** The Code avantage typed on the sign-up, as typed; the action normalizes it. */
  advantageCode?: string;
  /**
   * On the sign-up, the optional codes sit beside the e-mail fields. The CGU box, the submit
   * button and the footer then span both columns: the box stays on the left, the button takes
   * the full width, and the footer is centered under it.
   */
  beside?: ReactNode;
  /** Link to the other page, kept under the submit button. */
  footer?: ReactNode;
};

export function AuthForm({
  locale,
  mode,
  action,
  returnTo,
  referralCode,
  advantageCode,
  beside,
  footer,
}: Props) {
  const t = useTranslations("Auth");
  const boundAction = (prev: AuthActionState, formData: FormData) => action(locale, prev, formData);
  const [state, formAction, pending] = useActionState(boundAction, {});
  const [accepted, setAccepted] = useState(false);
  // Only the sign-up form holds the box: the login form's button never waits for it.
  const termsBlockSubmit = useTermsBlocksSubmit(mode === "login" || accepted);

  // Supabase's own messages (weak password, …) are shown as they come.
  function errorText(error: string): string {
    if (error === "rate_limited") return t("errorRateLimited");
    if (error === "failed") return t("errorSignUpFailed");
    if (error === "terms_required") return t("errorTermsRequired");
    if (error === "email_not_confirmed") return t("errorEmailNotConfirmed");
    if (error === "display_name_invalid") return t("errorDisplayNameInvalid");
    if (error === "display_name_reserved") return t("errorDisplayNameReserved");
    if (error === "display_name_taken") return t("errorDisplayNameTaken");
    return error;
  }

  if (state.checkEmail) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-white/85" role="status">
          {t("checkEmail", { email: state.checkEmail.email })}
        </p>
        {state.checkEmail.referralNotApplied && (
          <p className="text-sm text-white/85" role="status">
            {t("referralNotApplied")}
          </p>
        )}
        {state.checkEmail.advantageNotApplied && (
          <p className="text-sm text-white/85" role="status">
            {t("advantageNotApplied")}
          </p>
        )}
        <ResendConfirmationForm
          locale={locale}
          email={state.checkEmail.email}
          returnTo={returnTo}
          accountId={state.checkEmail.accountId}
        />
      </div>
    );
  }

  const fields = (
    <>
      {mode === "signup" && (
        <label className="flex flex-col gap-1.5 text-sm font-medium text-white/85">
          {t("displayName")}
          <input
            name="displayName"
            defaultValue={state.typed?.displayName}
            required
            maxLength={40}
            autoComplete="nickname"
            className="rounded-md border border-border bg-background px-3 py-2.5 text-white placeholder:text-muted focus:border-brand/60 focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-medium text-white/85">
        {t("email")}
        <input
          name="email"
          defaultValue={state.typed?.email}
          type="email"
          required
          autoComplete="email"
          className="rounded-md border border-border bg-background px-3 py-2.5 text-white placeholder:text-muted focus:border-brand/60 focus:outline-none focus:ring-2 focus:ring-brand/30"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-white/85">
        {t("password")}
        <input
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          className="rounded-md border border-border bg-background px-3 py-2.5 text-white placeholder:text-muted focus:border-brand/60 focus:outline-none focus:ring-2 focus:ring-brand/30"
        />
      </label>
    </>
  );
  const error = state.error ? (
    <p className="text-sm text-red-300" role="alert">
      {errorText(state.error)}
    </p>
  ) : null;
  const submit = (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={termsBlockSubmit || undefined}
      className="mt-1 w-full rounded-md bg-brand px-4 py-2.5 font-semibold text-white transition hover:bg-brand-strong disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:hover:bg-brand"
    >
      {mode === "login" ? t("submitLogin") : t("submitSignup")}
    </button>
  );
  const signupBeside = mode === "signup" && beside;

  return (
    <>
      <form action={formAction} className="flex flex-col gap-4">
        {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
        {referralCode && <input type="hidden" name="referralCode" value={referralCode} />}
        {advantageCode && <input type="hidden" name="advantageCode" value={advantageCode} />}
        {signupBeside ? (
          <div className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-x-6">
            <div className="order-2 flex flex-col gap-4 lg:order-1">{fields}</div>
            <div className="order-1 lg:order-2">{beside}</div>
          </div>
        ) : (
          fields
        )}
        {mode === "signup" && <AcceptTermsBox accepted={accepted} onAcceptedChange={setAccepted} />}
        {error}
        {submit}
      </form>
      {footer}
      {state.unconfirmedEmail && (
        <ResendConfirmationForm
          locale={locale}
          email={state.unconfirmedEmail}
          returnTo={returnTo}
        />
      )}
    </>
  );
}
