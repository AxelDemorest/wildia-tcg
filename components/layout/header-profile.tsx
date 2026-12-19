import { getTranslations } from "next-intl/server";
import { HeaderProfileMenu } from "@/components/layout/header-profile-menu";
import { resolveProfileAvatarUrl } from "@/lib/profiles/avatar-url";
import { displayLabel } from "@/lib/profiles/display-label";
import { getOwnProfile } from "@/server/profiles/queries";

type Props = {
  userId: string;
  locale: string;
};

export async function HeaderProfile({ userId, locale }: Props) {
  const tProfile = await getTranslations("Profile");
  const tHome = await getTranslations("Home");

  const profile = await getOwnProfile(userId).catch(() => null);
  const label = displayLabel(profile?.display_name, tProfile("anonymousName"));
  const avatarUrl = resolveProfileAvatarUrl(profile?.avatar_url);

  return (
    <HeaderProfileMenu
      userId={userId}
      locale={locale}
      avatarUrl={avatarUrl}
      avatarAlt={label}
      logoutLabel={tHome("logout")}
      profileLabel={tHome("profile")}
      settingsLabel={tProfile("settingsTitle")}
    />
  );
}
