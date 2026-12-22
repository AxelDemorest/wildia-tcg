"use client";

import { CloseIcon } from "@/components/ui/icons";
import {
  DISCORD_BANNER_DISMISSED_ATTR,
  DISCORD_BANNER_DISMISSED_KEY,
} from "@/lib/community/discord";

const bootScript = `try{if(localStorage.getItem(${JSON.stringify(DISCORD_BANNER_DISMISSED_KEY)})==="1")document.documentElement.setAttribute(${JSON.stringify(DISCORD_BANNER_DISMISSED_ATTR)},"")}catch(e){}`;

/** Runs before paint so a closed banner does not flash back on reload. */
export function DiscordBannerBoot() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: bootScript }}
    />
  );
}

export function DiscordBannerDismiss({ label }: { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-full text-white/90 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:right-2"
      onClick={() => {
        try {
          localStorage.setItem(DISCORD_BANNER_DISMISSED_KEY, "1");
        } catch {
          /* private mode: the banner still closes for this page */
        }
        document.documentElement.setAttribute(DISCORD_BANNER_DISMISSED_ATTR, "");
      }}
    >
      <CloseIcon className="size-4" />
    </button>
  );
}
