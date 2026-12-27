import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { noIndexMetadata } from "@/server/seo/metadata";
import { AuthSplit } from "@/components/auth/auth-split";
import { AuthCard } from "@/components/auth-card";
import { parseOAuthError } from "@/lib/auth/oauth-error";
import { safeReturnTo } from "@/lib/auth/return-to";
import { signIn, signInWithProvider } from "@/server/actions/auth";
import { getRequestUser } from "@/server/auth/require-user";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ returnTo?: string | string[]; error?: string | string[] }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Seo" });
  return noIndexMetadata(t("loginTitle"));
}

export default async function LoginPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { returnTo: rawReturnTo, error } = await searchParams;
  const returnTo = safeReturnTo(rawReturnTo, locale);
  const user = await getRequestUser();
  if (user) {
    redirect(returnTo);
  }

  return (
    <AuthSplit locale={locale} wideWall>
      <AuthCard
        locale={locale}
        mode="login"
        emailAction={signIn}
        oauthAction={signInWithProvider}
        returnTo={returnTo}
        oauthError={parseOAuthError(typeof error === "string" ? error : null)}
      />
    </AuthSplit>
  );
}
