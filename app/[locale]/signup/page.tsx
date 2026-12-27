import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { noIndexMetadata } from "@/server/seo/metadata";
import { AuthSplit } from "@/components/auth/auth-split";
import { AuthCard } from "@/components/auth-card";
import { safeReturnTo } from "@/lib/auth/return-to";
import { signInWithProvider, signUp } from "@/server/actions/auth";
import { getRequestUser } from "@/server/auth/require-user";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ returnTo?: string | string[] }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Seo" });
  return noIndexMetadata(t("signupTitle"));
}

export default async function SignupPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const returnTo = safeReturnTo((await searchParams).returnTo, locale);
  const user = await getRequestUser();
  if (user) {
    redirect(returnTo);
  }

  return (
    <AuthSplit locale={locale}>
      <AuthCard
        locale={locale}
        mode="signup"
        emailAction={signUp}
        oauthAction={signInWithProvider}
        returnTo={returnTo}
      />
    </AuthSplit>
  );
}
