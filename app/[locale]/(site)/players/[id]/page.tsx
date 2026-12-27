import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DEFAULT_PROFILE_HUB_TAB, PLAYER_ID_RE, profileHubPath } from "@/lib/profiles/hub";
import { getRequestUser } from "@/server/auth/require-user";
import { getPublicProfileForViewer } from "@/server/profiles/queries";

type Props = {
  params: Promise<{ locale: string; id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const anonymousName = (await getTranslations({ locale, namespace: "Profile" }))("anonymousName");
  if (!PLAYER_ID_RE.test(id)) return { title: anonymousName };
  const viewer = await getRequestUser();
  const profile = await getPublicProfileForViewer(id, viewer?.id ?? null).catch(() => null);
  if (!profile) return { title: anonymousName };
  return {
    title: profile.display_name ?? anonymousName,
    description: profile.bio ?? undefined,
  };
}

export default async function PlayerHubIndexPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  if (!PLAYER_ID_RE.test(id)) notFound();

  redirect(`/${locale}${profileHubPath(id, DEFAULT_PROFILE_HUB_TAB)}`);
}
