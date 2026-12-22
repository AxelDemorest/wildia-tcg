"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { CloseIcon, PauseIcon, PlayIcon } from "@/components/ui/icons";
import { DISCORD_BANNER_DISMISSED_ATTR } from "@/lib/community/discord";

const TRACK_SRC = "/audio/background_ambiance_wildia.MP3";
const DEFAULT_VOLUME = 0.4;
const HIDDEN_KEY = "wildia.ambiance-player.hidden";

/** Pause volontaire dans l’onglet courant. Un rechargement complet relance la piste. */
let userPaused = false;

const noSubscription = () => () => {};
const hiddenListeners = new Set<() => void>();

function subscribeHidden(onStoreChange: () => void) {
  hiddenListeners.add(onStoreChange);
  return () => {
    hiddenListeners.delete(onStoreChange);
  };
}

function emitHidden() {
  for (const listener of hiddenListeners) listener();
}

function readHidden(): boolean {
  try {
    return sessionStorage.getItem(HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
}

export function AmbiancePlayer() {
  const t = useTranslations("Layout.ambiance");
  const audioRef = useRef<HTMLAudioElement>(null);
  const clientReady = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  const hidden = useSyncExternalStore(subscribeHidden, readHidden, () => false);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(DEFAULT_VOLUME);
  const [bannerOffset, setBannerOffset] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = volume;
  }, [volume, clientReady, hidden]);

  useEffect(() => {
    if (hidden) {
      audioRef.current?.pause();
    }
  }, [hidden]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!clientReady || hidden || !audio) return;

    audio.loop = true;

    const syncPlaying = () => setPlaying(!audio.paused);
    audio.addEventListener("play", syncPlaying);
    audio.addEventListener("pause", syncPlaying);
    syncPlaying();

    const playMuted = () => {
      audio.muted = true;
      void audio.play().catch(() => undefined);
    };

    // Sans activation utilisateur, le navigateur bloque l’autoplay sonore mais autorise l’autoplay muet.
    const tryPlay = (event?: Event) => {
      if (userPaused) return;
      if (event?.target instanceof Node && event.target !== audio) {
        const controls = audio.closest("[role='region']");
        if (controls?.contains(event.target)) return;
      }
      if (!audio.paused && !audio.muted) return;

      const hasActivation = navigator.userActivation?.hasBeenActive ?? true;
      if (audio.muted && !hasActivation) {
        if (audio.paused) playMuted();
        return;
      }
      audio.muted = false;
      audio.play().catch(playMuted);
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") tryPlay();
    };

    audio.addEventListener("canplay", tryPlay);
    window.addEventListener("pointerdown", tryPlay);
    window.addEventListener("click", tryPlay);
    window.addEventListener("touchend", tryPlay);
    window.addEventListener("keydown", tryPlay);
    document.addEventListener("visibilitychange", onVisibility);
    tryPlay();

    return () => {
      audio.removeEventListener("play", syncPlaying);
      audio.removeEventListener("pause", syncPlaying);
      audio.removeEventListener("canplay", tryPlay);
      window.removeEventListener("pointerdown", tryPlay);
      window.removeEventListener("click", tryPlay);
      window.removeEventListener("touchend", tryPlay);
      window.removeEventListener("keydown", tryPlay);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [clientReady, hidden]);

  useEffect(() => {
    if (!clientReady || hidden) return;
    const audio = audioRef.current;
    return () => {
      audio?.pause();
    };
  }, [clientReady, hidden]);

  useEffect(() => {
    if (!clientReady || hidden) return;
    const update = () => {
      const banner = document.querySelector("[data-discord-banner]");
      const visible =
        banner instanceof HTMLElement &&
        banner.getClientRects().length > 0 &&
        !document.documentElement.hasAttribute(DISCORD_BANNER_DISMISSED_ATTR);
      setBannerOffset(
        visible ? Math.max(0, Math.round(banner.getBoundingClientRect().bottom)) : 0,
      );
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const banner = document.querySelector("[data-discord-banner]");
    const resizeObserver = new ResizeObserver(update);
    if (banner instanceof HTMLElement) resizeObserver.observe(banner);
    const mutationObserver = new MutationObserver(update);
    mutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: [DISCORD_BANNER_DISMISSED_ATTR],
    });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [clientReady, hidden]);

  function togglePlayback() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused || audio.muted) {
      userPaused = false;
      audio.muted = false;
      void audio.play().catch(() => undefined);
    } else {
      userPaused = true;
      audio.pause();
    }
  }

  function hidePlayer() {
    audioRef.current?.pause();
    try {
      sessionStorage.setItem(HIDDEN_KEY, "1");
      userPaused = false;
    } catch {
      /* ignore */
    }
    emitHidden();
  }

  if (!clientReady || hidden) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-3"
      style={{ top: `calc(0.5rem + ${bannerOffset}px)` }}
    >
      <div
        className="pointer-events-auto flex items-center gap-2 rounded-full border border-border bg-background/90 px-2 py-1 shadow-[0_12px_32px_-16px_rgb(0_0_0/0.8)] backdrop-blur-md"
        role="region"
        aria-label={t("label")}
      >
        <audio ref={audioRef} src={TRACK_SRC} preload="auto" playsInline />
        <button
          type="button"
          onClick={togglePlayback}
          className="grid size-8 place-items-center rounded-full text-white/85 transition hover:bg-white/[0.08] hover:text-white"
          aria-label={playing ? t("pause") : t("play")}
        >
          {playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
        </button>
        <label className="flex items-center gap-1.5 pr-1">
          <span className="sr-only">{t("volume")}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(event) => {
              setVolume(Number(event.target.value));
              const audio = audioRef.current;
              if (audio?.muted && !userPaused) {
                audio.muted = false;
                void audio.play().catch(() => undefined);
              }
            }}
            className="h-1 w-20 cursor-pointer accent-[var(--brand)] sm:w-24"
          />
        </label>
        <button
          type="button"
          onClick={hidePlayer}
          className="grid size-7 place-items-center rounded-full text-muted transition hover:bg-white/[0.08] hover:text-white"
          aria-label={t("hide")}
        >
          <CloseIcon className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
