"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { headerControlClass } from "@/components/layout/header-dropdown";
import { useHeaderMenu } from "@/components/layout/use-header-menu";
import { BinderIcon, ProfileIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { MOCK_AVATAR_PATH } from "@/lib/profiles/mock-avatar";
import { signOut } from "@/server/actions/auth";

type Props = {
  userId: string;
  locale: string;
  avatarUrl: string;
  avatarAlt: string;
  logoutLabel: string;
  profileLabel: string;
  collectionLabel: string;
  settingsLabel: string;
};

const itemClass =
  "flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm text-foreground transition-colors hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

const iconClass = "size-[18px] shrink-0 text-white/55";

export function HeaderProfileMenu({
  userId,
  locale,
  avatarUrl,
  avatarAlt,
  logoutLabel,
  profileLabel,
  collectionLabel,
  settingsLabel,
}: Props) {
  const { open, setOpen, rootRef } = useHeaderMenu();
  const menuRef = useRef<HTMLDivElement>(null);
  const [present, setPresent] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const menuId = useId();

  // The panel mounts as soon as it opens, and stays mounted while it fades out.
  if (open && !present) setPresent(true);

  // Unmount once the exit animation has settled: finished, cancelled, or never run (reduced
  // motion, animations turned off by the browser or an extension). Waiting for `animationend`
  // alone left the closed panel on screen, unclickable, whenever that event never came.
  useEffect(() => {
    if (open || !present) return;
    let active = true;
    const exits = menuRef.current?.getAnimations().map((animation) => animation.finished) ?? [];
    void Promise.allSettled(exits).then(() => {
      if (active) setPresent(false);
    });
    return () => {
      active = false;
    };
  }, [open, present]);

  function close() {
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative self-center">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={menuId}
        aria-label={avatarAlt}
        onClick={() => setOpen((value) => !value)}
        className={`${headerControlClass} transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
      >
        <Image
          src={avatarFailed ? MOCK_AVATAR_PATH : avatarUrl}
          alt=""
          fill
          sizes="36px"
          className="object-cover"
          onError={() => setAvatarFailed(true)}
        />
      </button>

      {present && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          data-state={open ? "open" : "closed"}
          className={`header-profile-menu absolute right-0 top-[calc(100%+0.625rem)] z-50 w-72 rounded-2xl bg-[#161716] p-1.5 text-foreground shadow-[0_24px_48px_-20px_rgb(0_0_0/0.8)] ${open ? "" : "pointer-events-none"}`}
        >
          <Link href={`/players/${userId}`} role="menuitem" className={itemClass} onClick={close}>
            <ProfileIcon className={iconClass} />
            {profileLabel}
          </Link>
          <Link
            href={`/players/${userId}/collection`}
            role="menuitem"
            className={itemClass}
            onClick={close}
          >
            <BinderIcon className={iconClass} />
            {collectionLabel}
          </Link>
          <Link
            href={`/players/${userId}/settings`}
            role="menuitem"
            className={itemClass}
            onClick={close}
          >
            <SettingsIcon className={iconClass} />
            {settingsLabel}
          </Link>
          <div className="mt-1 flex items-center gap-3 px-3 py-2">
            <p className="min-w-0 flex-1 text-white/30 truncate text-sm">V1.0 - 2026</p>
            <form action={signOut.bind(null, locale)} role="none" onSubmit={close}>
              <button
                type="submit"
                role="menuitem"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] px-2.5 text-sm text-foreground transition-colors bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <LogoutIcon />
                {logoutLabel}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function SettingsIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
    >
      <circle cx="12" cy="12" r="3" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 3.5v2.2M12 18.3V20.5M3.5 12h2.2M18.3 12h2.2M6.1 6.1l1.6 1.6M16.3 16.3l1.6 1.6M17.9 6.1l-1.6 1.6M7.7 16.3l-1.6 1.6"
      />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"
      />
      <path strokeLinecap="round" strokeLinejoin="round" d="m16 17 5-5-5-5" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12H9" />
    </svg>
  );
}
