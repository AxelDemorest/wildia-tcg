import { getFormatter, getTranslations } from "next-intl/server";
import { ProfileAvatar } from "@/components/profile/profile-avatar";
import { ProfileHubNav } from "@/components/profile/profile-hub-nav";
import { ProfileHubStatsPills } from "@/components/profile/profile-hub-stats-pills";
import { Link } from "@/i18n/navigation";
import type { CollectionStats } from "@/lib/inventory/collection-stats";
import { resolveProfileAvatarUrl } from "@/lib/profiles/avatar-url";
import { profileHubPath } from "@/lib/profiles/hub";
import type { PublicProfile } from "@/lib/profiles/types";

type Props = {
  profile: PublicProfile;
  isOwn: boolean;
  locale: string;
  stats: CollectionStats;
  palierTag: string | null;
  children: React.ReactNode;
};

export async function ProfileHubShell({ profile, isOwn, stats, palierTag, children }: Props) {
  const t = await getTranslations("Profile");
  const tHub = await getTranslations("Profile.hub");
  const format = await getFormatter();

  const displayName = profile.display_name ?? t("anonymousName");
  const memberSince = format.dateTime(new Date(profile.created_at), {
    year: "numeric",
    month: "long",
  });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 sm:px-4 lg:px-8">
      <header
        data-tour="profile"
        className="flex flex-col gap-6 rounded-lg bg-white/[0.04] p-5 sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <span className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-md bg-white/[0.04] sm:size-[72px]">
              <ProfileAvatar
                src={resolveProfileAvatarUrl(profile.avatar_url)}
                sizes="72px"
                iconClassName="size-8 text-muted"
              />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {displayName}
                {palierTag ? (
                  <span className="ml-2 align-middle text-sm font-semibold text-secondary sm:text-base">
                    {palierTag}
                  </span>
                ) : null}
              </h1>
              <p className="mt-1 text-xs text-muted sm:text-sm">
                {tHub("memberSince", { date: memberSince })}
              </p>
            </div>
          </div>

          {isOwn && (
            <Link
              href={profileHubPath(profile.id, "settings")}
              className="inline-flex shrink-0 items-center justify-center self-start rounded-md border border-border-strong bg-white/[0.03] px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {t("editProfile")}
            </Link>
          )}
        </div>

        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
          {profile.bio ? (
            <div className="min-w-0 flex-1 lg:max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
                {t("bio")}
              </p>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-muted">
                {profile.bio}
              </p>
            </div>
          ) : (
            <span aria-hidden className="hidden lg:block lg:flex-1" />
          )}
          <ProfileHubStatsPills stats={stats} isOwn={isOwn} />
        </div>
      </header>

      <ProfileHubNav profileId={profile.id} isOwn={isOwn} />

      <div className="flex min-w-0 flex-col gap-5">{children}</div>
    </div>
  );
}
