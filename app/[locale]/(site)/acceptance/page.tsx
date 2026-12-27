import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { noIndexMetadata } from "@/server/seo/metadata";
import { AcceptanceForm } from "@/components/legal/acceptance-form";
import { DeleteAccountSection } from "@/components/profile/delete-account-section";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { knownLocaleOrDefault, safeReturnTo } from "@/lib/auth/return-to";
import {
  acceptanceScreenState,
  ADVANTAGE_NOT_APPLIED,
  REFERRAL_NOT_APPLIED,
} from "@/lib/legal/acceptance-gate";
import { formatEffectiveDate } from "@/lib/legal/effective-date";
import { CURRENT_LEGAL_VERSION } from "@/lib/legal/legal-version";
import { signOut } from "@/server/actions/auth";
import { getRequestUser } from "@/server/auth/require-user";
import { readOwnAcceptedVersion } from "@/server/legal/acceptances";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    returnTo?: string | string[];
    referral?: string | string[];
    advantage?: string | string[];
  }>;
};

export const dynamic = "force-dynamic";

export const metadata: Metadata = noIndexMetadata();

/** The écran d'acceptation: where a player who has not accepted the current texts is held. */
export default async function AcceptancePage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Auth.acceptance");
  const { returnTo: rawReturnTo, referral, advantage } = await searchParams;
  const user = await getRequestUser();

  const state = await acceptanceScreenState(
    { locale, returnTo: rawReturnTo, userId: user?.id ?? null },
    {
      readAcceptedVersion: readOwnAcceptedVersion,
      logError: (error) => console.error("Reading the accepted version failed.", error),
    },
  );
  if (state.kind === "redirect") redirect(state.to);

  const knownLocale = knownLocaleOrDefault(locale);
  return (
    <div className="flex flex-1 flex-col items-center gap-6 px-6 py-16">
      <Surface className="flex w-full max-w-sm flex-col gap-4 p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold uppercase tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted">
          {state.wording === "updated"
            ? t("updated", { date: formatEffectiveDate(CURRENT_LEGAL_VERSION, knownLocale) })
            : t("newAccount")}
        </p>
        {state.wording === "new_account" && referral === REFERRAL_NOT_APPLIED && (
          <p className="text-sm text-muted" role="status">
            {t("referralNotApplied")}
          </p>
        )}
        {state.wording === "new_account" && advantage === ADVANTAGE_NOT_APPLIED && (
          <p className="text-sm text-muted" role="status">
            {t("advantageNotApplied")}
          </p>
        )}
        <AcceptanceForm locale={locale} returnTo={safeReturnTo(rawReturnTo, locale)} />
        <form action={signOut.bind(null, locale)}>
          <Button type="submit" variant="secondary" className="w-full">
            {t("signOut")}
          </Button>
        </form>
      </Surface>
      <div className="w-full max-w-sm">
        <DeleteAccountSection locale={locale} />
      </div>
    </div>
  );
}
