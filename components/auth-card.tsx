"use client";

import { useTranslations } from "next-intl";
import { AuthMethods } from "@/components/auth-methods";
import { Surface } from "@/components/ui/surface";
import { Link } from "@/i18n/navigation";
import type { OAuthErrorCode } from "@/lib/auth/oauth-error";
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
  /** What went wrong with a provider sign-in, shown above the OAuth buttons. */
  oauthError?: OAuthErrorCode | null;
};

/** The sign-in screen of both pages: OAuth on top, a separator, the e-mail form, the other page. On the sign-up, the optional codes sit beside the e-mail fields; the CGU box stays left, the submit button spans the card, and the other-page link is centered under it. */
export function AuthCard({ locale, mode, emailAction, oauthAction, returnTo, oauthError }: Props) {
  const t = useTranslations("Auth");
  // The home is the pages' own fallback: no need to carry it.
  const query = returnTo === `/${locale}` ? undefined : { returnTo };
  const signup = mode === "signup";

  const heading = (
    <h1 className="text-2xl font-extrabold uppercase tracking-tight">
      {mode === "login" ? t("loginTitle") : t("signupTitle")}
    </h1>
  );
  const oauthAlert = oauthError ? (
    <p className="text-sm text-red-300" role="alert">
      {t(`oauthError.${oauthError}`)}
    </p>
  ) : null;
  const crossLink = (
    <p className="text-center text-sm text-muted">
      {mode === "login" ? t("noAccount") : t("haveAccount")}{" "}
      <Link
        href={{ pathname: mode === "login" ? "/signup" : "/login", query }}
        className="font-semibold text-brand hover:underline"
      >
        {mode === "login" ? t("createAccount") : t("logIn")}
      </Link>
    </p>
  );

  if (signup) {
    return (
      <Surface className="my-auto flex w-full max-w-3xl flex-col gap-4 p-5 sm:p-6">
        <AuthMethods
          locale={locale}
          mode={mode}
          emailAction={emailAction}
          oauthAction={oauthAction}
          returnTo={returnTo}
          header={
            <>
              {heading}
              {oauthAlert}
            </>
          }
          footer={crossLink}
        />
      </Surface>
    );
  }

  return (
    <Surface className="my-auto flex w-full max-w-sm flex-col gap-4 p-6 sm:p-8">
      {heading}
      {oauthAlert}
      <AuthMethods
        locale={locale}
        mode={mode}
        emailAction={emailAction}
        oauthAction={oauthAction}
        returnTo={returnTo}
      />
      {crossLink}
    </Surface>
  );
}
