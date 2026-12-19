"use client";

import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import headerLogo from "@/assets/brand/header-logo.png";

type Phase = "idle" | "loading" | "done" | "leaving";

const TRICKLE_MS = 200;
const TRICKLE_CEILING = 88;
const FILL_MS = 450;
const FADE_MS = 300;
const GIVE_UP_MS = 12_000;

/** Same-origin link click that will change the page (path or query), opened in this tab. */
function isPageNavigation(event: MouseEvent): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }
  const anchor = (event.target as Element | null)?.closest?.("a[href]");
  if (!(anchor instanceof HTMLAnchorElement)) return false;
  if (anchor.target && anchor.target !== "_self") return false;
  if (anchor.hasAttribute("download")) return false;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return false;
  return url.pathname !== window.location.pathname || url.search !== window.location.search;
}

/**
 * Full-screen loader shown between two pages: the Wildia logo fills with green from left to
 * right while the next page loads, completes its fill once the page is there, then fades out.
 */
export function RouteLoader() {
  const t = useTranslations("Layout");
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;

  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [seenRouteKey, setSeenRouteKey] = useState(routeKey);

  if (seenRouteKey !== routeKey) {
    setSeenRouteKey(routeKey);
    if (phase === "loading") {
      setPhase("done");
      setProgress(100);
    }
  }

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (!isPageNavigation(event)) return;
      setProgress(8);
      setPhase("loading");
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (phase === "loading") {
      const trickle = window.setInterval(() => {
        setProgress((value) => value + (TRICKLE_CEILING - value) * 0.12);
      }, TRICKLE_MS);
      const giveUp = window.setTimeout(() => setPhase("leaving"), GIVE_UP_MS);
      return () => {
        window.clearInterval(trickle);
        window.clearTimeout(giveUp);
      };
    }
    if (phase === "done") {
      const timer = window.setTimeout(() => setPhase("leaving"), FILL_MS);
      return () => window.clearTimeout(timer);
    }
    if (phase === "leaving") {
      const timer = window.setTimeout(() => {
        setPhase("idle");
        setProgress(0);
      }, FADE_MS);
      return () => window.clearTimeout(timer);
    }
  }, [phase]);

  if (phase === "idle") return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="route-loader fixed inset-0 z-[100] flex items-center justify-center bg-background"
      data-phase={phase}
    >
      <span className="sr-only">{t("routeLoading")}</span>
      <div aria-hidden className="relative w-[min(72vw,22rem)]">
        <Image
          src={headerLogo}
          alt=""
          width={headerLogo.width}
          height={headerLogo.height}
          priority
          className="h-auto w-full opacity-20"
        />
        <span
          className="route-loader-fill absolute inset-0 bg-gradient-to-r from-secondary to-brand"
          style={{
            maskImage: `url(${headerLogo.src})`,
            WebkitMaskImage: `url(${headerLogo.src})`,
            maskSize: "100% 100%",
            WebkitMaskSize: "100% 100%",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
            clipPath: `inset(0 ${100 - progress}% 0 0)`,
          }}
        />
      </div>
    </div>
  );
}
