"use client";

import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { AuthForm } from "@/components/auth-form";
import { OAuthSignInForm } from "@/components/oauth-sign-in-form";
import { ADVANTAGE_CODE_MAX_LENGTH } from "@/lib/advantage/code";
import { REFERRAL_CODE_MAX_LENGTH } from "@/lib/referrals/referral-code";
import type { AuthActionState } from "@/server/actions/auth";

type Action = (
  locale: string,
  prev: AuthActionState,
  formData: FormData,
) => Promise<AuthActionState>;

type Props = {
  locale: string;
  mode: "login" | "signup";
  emailAction: Action;
  oauthAction: Action;
  /** Where to come back to once signed in, an internal path (`safeReturnTo`). */
  returnTo: string;
  /** Title and alerts, kept above the sign-up methods. */
  header?: ReactNode;
  /** Link to the other page, kept under the e-mail form. */
  footer?: ReactNode;
};

const CODE_INPUT_CLASS =
  "rounded-md border border-border bg-background px-3 py-2.5 uppercase text-white placeholder:text-muted focus:border-brand/60 focus:outline-none focus:ring-2 focus:ring-brand/30";

/**
 * The ways to sign in: the OAuth buttons, a separator, the e-mail form. On the sign-up, the
 * OAuth buttons and the separator take the full card width; the optional Code de parrainage and
 * Code avantage sit beside the e-mail fields in a column of the same width, and serve both ways:
 * each form sends the typed value in a hidden input, so it also stays typed after a refused
 * sign-up. The CGU box, the submit button and the link to the login then span the card.
 */
export function AuthMethods({
  locale,
  mode,
  emailAction,
  oauthAction,
  returnTo,
  header,
  footer,
}: Props) {
  const t = useTranslations("Auth");
  const hintId = useId();
  const [referralCode, setReferralCode] = useState("");
  const [advantageCode, setAdvantageCode] = useState("");
  const advantageHintId = useId();
  const typedReferralCode = mode === "signup" ? referralCode : undefined;
  const typedAdvantageCode = mode === "signup" ? advantageCode : undefined;
  const signup = mode === "signup";

  const oauth = (
    <OAuthSignInForm
      locale={locale}
      action={oauthAction}
      returnTo={returnTo}
      referralCode={typedReferralCode}
      advantageCode={typedAdvantageCode}
    />
  );
  const separator = (
    <div className="flex w-full items-center gap-3 text-xs uppercase text-muted before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
      <span>{t("separator")}</span>
    </div>
  );
  if (!signup) {
    return (
      <>
        {oauth}
        {separator}
        <AuthForm locale={locale} mode={mode} action={emailAction} returnTo={returnTo} />
      </>
    );
  }

  const codes = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-white/85">
          {t("referralCode")}
          <input
            value={referralCode}
            onChange={(event) => setReferralCode(event.target.value)}
            maxLength={REFERRAL_CODE_MAX_LENGTH}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-describedby={hintId}
            className={CODE_INPUT_CLASS}
          />
        </label>
        <p id={hintId} className="text-xs text-muted">
          {t("referralCodeHint")}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-white/85">
          {t("advantageCode")}
          <input
            value={advantageCode}
            onChange={(event) => setAdvantageCode(event.target.value)}
            maxLength={ADVANTAGE_CODE_MAX_LENGTH}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-describedby={advantageHintId}
            className={CODE_INPUT_CLASS}
          />
        </label>
        <p id={advantageHintId} className="text-xs text-muted">
          {t("advantageCodeHint")}
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {header}
      {oauth}
      {separator}
      <AuthForm
        locale={locale}
        mode={mode}
        action={emailAction}
        returnTo={returnTo}
        referralCode={typedReferralCode}
        advantageCode={typedAdvantageCode}
        beside={codes}
        footer={footer}
      />
    </div>
  );
}
