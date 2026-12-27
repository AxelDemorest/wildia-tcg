import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdvantageCodeForm } from "@/components/profile/advantage-code-form";
import { DeleteAccountSection } from "@/components/profile/delete-account-section";
import { PalierTagForm } from "@/components/profile/palier-tag-form";
import { ProfileSettingsForm } from "@/components/profile/profile-settings-form";
import { knownLocaleOrDefault } from "@/i18n/routing";
import { PLAYER_ID_RE } from "@/lib/profiles/hub";
import { showcaseSlotsFromRows } from "@/lib/profiles/showcase";
import { getRequestUser } from "@/server/auth/require-user";
import { listUserCollection } from "@/server/inventory/queries";
import { getOwnMuteAmbiance } from "@/server/profiles/ambiance";
import { getOwnProfile } from "@/server/profiles/queries";
import { listShowcaseSlots } from "@/server/profiles/showcase";
import { getProfileShowcaseView } from "@/server/profiles/showcase-page";
import { getOwnPalierChoice } from "@/server/paliers/queries";
import { Link } from "@/i18n/navigation";

type Props = { params: Promise<{ locale: string; id: string }> };

export default async function PlayerSettingsPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Profile");

  if (!PLAYER_ID_RE.test(id)) notFound();

  const viewer = await getRequestUser();
  if (viewer?.id !== id) notFound();

  const profile = await getOwnProfile(id);
  const ownedCards = await listUserCollection(id, locale, "name");
  const showcaseRows = await listShowcaseSlots(id);
  const showcaseViews = await getProfileShowcaseView(id, locale);
  const muteAmbiance = await getOwnMuteAmbiance(id);
  const palierChoice = await getOwnPalierChoice(id, knownLocaleOrDefault(locale));

  return (
    <div className="flex w-full flex-col gap-5">
      <header className="space-y-1">
        <h2 className="text-2xl font-extrabold uppercase tracking-tight text-foreground">
          {t("settingsTitle")}
        </h2>
        <p className="text-sm text-muted">{t("settingsSubtitle")}</p>
        <Link
          href={`/players/${id}`}
          className="inline-flex text-sm font-semibold text-secondary transition hover:text-white"
        >
          {t("viewPublic")}
        </Link>
      </header>

      <PalierTagForm
        locale={locale}
        held={palierChoice.held}
        chosenPalierId={palierChoice.chosenPalierId}
      />

      <ProfileSettingsForm
        locale={locale}
        displayName={profile?.display_name ?? null}
        bio={profile?.bio ?? null}
        isPublic={profile?.is_public ?? true}
        muteAmbiance={muteAmbiance}
        showcaseSlots={showcaseSlotsFromRows(showcaseRows)}
        showcaseViews={showcaseViews}
        ownedCards={ownedCards}
      />

      <AdvantageCodeForm />

      <DeleteAccountSection locale={locale} />
    </div>
  );
}
