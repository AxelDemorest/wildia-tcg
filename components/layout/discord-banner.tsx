import Image from "next/image";
import type { StaticImageData } from "next/image";
import { getTranslations } from "next-intl/server";
import discordIcon from "@/assets/brand/discord-icon.svg";
import {
  DiscordBannerBoot,
  DiscordBannerDismiss,
} from "@/components/layout/discord-banner-dismiss";
import {
  DISCORD_BANNER_DISMISSED_ATTR,
  DISCORD_INVITE_URL,
} from "@/lib/community/discord";

const icon = discordIcon as StaticImageData;

/**
 * Site-wide invite to the official Discord server. The message opens the invite in a new tab;
 * the cross on the right closes the banner.
 */
export async function DiscordBanner() {
  const t = await getTranslations("Layout.discordBanner");

  return (
    <>
      <DiscordBannerBoot />
      <style>{`html[${DISCORD_BANNER_DISMISSED_ATTR}] [data-discord-banner]{display:none}`}</style>
      <div
        data-discord-banner
        className="relative shrink-0 bg-[#5865F2] text-white transition hover:bg-[#4752C4]"
      >
        <a
          href={DISCORD_INVITE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-12 py-2.5 text-center text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-inset"
        >
          <Image
            src={icon}
            alt=""
            width={20}
            height={20}
            unoptimized
            className="size-5 shrink-0 brightness-0 invert"
          />
          <span>{t("message")}</span>
          <span className="font-semibold underline underline-offset-2">{t("cta")}</span>
        </a>
        <DiscordBannerDismiss label={t("dismiss")} />
      </div>
    </>
  );
}
