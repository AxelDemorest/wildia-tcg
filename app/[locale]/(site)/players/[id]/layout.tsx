import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { noIndexMetadata } from "@/server/seo/metadata";
import { PrivateProfile } from "@/components/profile/private-profile";
import { ProfileHubShell } from "@/components/profile/profile-hub-shell";
import { resolveProfileHubView } from "@/lib/profiles/hub-access";
import { PLAYER_ID_RE } from "@/lib/profiles/hub";
import { getRequestUser } from "@/server/auth/require-user";
import { knownLocaleOrDefault } from "@/i18n/routing";
import { getProfileCollectionStats } from "@/server/inventory/collection-stats";
import { visiblePalierTagForProfile } from "@/server/paliers/queries";
import { getProfileAccessRow, getPublicProfileForViewer } from "@/server/profiles/queries";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string; id: string }>;
};

export const metadata: Metadata = noIndexMetadata();

export default async function PlayerHubLayout({ children, params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  if (!PLAYER_ID_RE.test(id)) notFound();

  const viewer = await getRequestUser();
  const profile = await getPublicProfileForViewer(id, viewer?.id ?? null).catch(() => null);
  if (!profile) {
    const view = await resolveProfileHubView({
      viewerId: viewer?.id ?? null,
      profileId: id,
      readRow: () => getProfileAccessRow(id),
    });
    if (view === "private") return <PrivateProfile />;
    notFound();
  }

  const isOwn = viewer?.id === profile.id;
  const [stats, palierTag] = await Promise.all([
    getProfileCollectionStats(profile.id, locale, { includeOpens: isOwn }),
    visiblePalierTagForProfile({
      profileId: profile.id,
      viewerId: viewer?.id ?? null,
      locale: knownLocaleOrDefault(locale),
    }),
  ]);

  return (
    <ProfileHubShell
      profile={profile}
      isOwn={isOwn}
      locale={locale}
      stats={stats}
      palierTag={palierTag}
    >
      {children}
    </ProfileHubShell>
  );
}
