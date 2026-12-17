"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { AuthForm } from "@/components/auth-form";
import { OAuthSignInForm } from "@/components/oauth-sign-in-form";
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
};

/**
 * The ways to sign in: the OAuth buttons, a separator, the e-mail form. On the sign-up, the
 * optional Code de parrainage field sits above both and serves both: each form sends the typed
 * value in a hidden input, so it also stays typed after a refused sign-up.
 */
export function AuthMethods({ locale, mode, emailAction, oauthAction, returnTo }: Props) {
  const t = useTranslations("Auth");
  const hintId = useId();
  const [referralCode, setReferralCode] = useState("");
  const typedReferralCode = mode === "signup" ? referralCode : undefined;

  return (
    <>
      {mode === "signup" && (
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
              className="rounded-md border border-border bg-background px-3 py-2.5 uppercase text-white placeholder:text-muted focus:border-brand/60 focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </label>
          <p id={hintId} className="text-xs text-muted">
            {t("referralCodeHint")}
          </p>
        </div>
      )}
      <OAuthSignInForm
        locale={locale}
        action={oauthAction}
        returnTo={returnTo}
        referralCode={typedReferralCode}
      />
      <div className="flex items-center gap-3 text-xs uppercase text-muted before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        <span>{t("separator")}</span>
      </div>
      <AuthForm
        locale={locale}
        mode={mode}
        action={emailAction}
        returnTo={returnTo}
        referralCode={typedReferralCode}
      />
    </>
  );
}
