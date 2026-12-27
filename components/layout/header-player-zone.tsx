"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { HeaderCurrencyOrb } from "@/components/layout/header-currency-orb";
import { HeaderNotifications } from "@/components/layout/header-notifications";
import { HeaderProfileMenu } from "@/components/layout/header-profile-menu";
import { HeaderProfileSkeleton } from "@/components/layout/header-profile-skeleton";
import { usePlayerSession } from "@/components/layout/player-session";
import { resolveProfileAvatarUrl } from "@/lib/profiles/avatar-url";
import { displayLabel } from "@/lib/profiles/display-label";

type Props = {
  locale: string;
  /** What a visitor sees: a server component, so it comes as a slot. */
  guestActions: ReactNode;
};

/** The part of the header that depends on the player, read by the browser. */
export function HeaderPlayerZone({ locale, guestActions }: Props) {
  const session = usePlayerSession();
  const tHome = useTranslations("Home");
  const tProfile = useTranslations("Profile");

  if (session.status === "loading") return <HeaderProfileSkeleton />;
  if (session.status === "visitor") return guestActions;

  return (
    <>
      <HeaderCurrencyOrb />
      <HeaderNotifications />
      {session.profile === undefined ? (
        <HeaderProfileSkeleton />
      ) : (
        <HeaderProfileMenu
          userId={session.userId}
          locale={locale}
          avatarUrl={resolveProfileAvatarUrl(session.profile?.avatar_url)}
          avatarAlt={displayLabel(session.profile?.display_name, tProfile("anonymousName"))}
          logoutLabel={tHome("logout")}
          profileLabel={tHome("profile")}
          settingsLabel={tProfile("settingsTitle")}
        />
      )}
    </>
  );
}
