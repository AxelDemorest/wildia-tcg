"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BellIcon } from "@/components/ui/icons";
import { headerControlClass, headerDropdownClass, HeaderMenuClose } from "@/components/layout/header-dropdown";
import { useHeaderMenu } from "@/components/layout/use-header-menu";

type Folder = "inbox" | "following" | "archive";
type Tab = "all" | "following" | "archive";
type Presence = "online" | "away" | "offline";

type Notice = {
  id: string;
  name: string;
  message: string;
  time: string;
  unread: boolean;
  folder: Folder;
  presence: Presence;
  initials: string;
  tone: string;
  actions: { label: string; variant: "primary" | "secondary" }[];
};

const NOTICES: Record<"fr" | "en", Notice[]> = {
  fr: [
    {
      id: "mythic",
      name: "Léa Morel",
      message: "a tiré une carte mythique",
      time: "7 décembre 2026 · 12:35",
      unread: true,
      folder: "inbox",
      presence: "online",
      initials: "LM",
      tone: "bg-brand/25 text-secondary",
      actions: [
        { label: "Voir", variant: "primary" },
        { label: "Profil", variant: "secondary" },
      ],
    },
    {
      id: "follow",
      name: "Inès Bernard",
      message: "vous suit désormais",
      time: "6 décembre 2026 · 21:12",
      unread: true,
      folder: "following",
      presence: "away",
      initials: "IB",
      tone: "bg-accent/15 text-accent",
      actions: [{ label: "Suivre", variant: "secondary" }],
    },
    {
      id: "salon",
      name: "Hugo Martin",
      message: "a écrit dans le salon",
      time: "6 décembre 2026 · 20:56",
      unread: false,
      folder: "inbox",
      presence: "offline",
      initials: "HM",
      tone: "bg-white/10 text-foreground",
      actions: [],
    },
    {
      id: "farm",
      name: "Wildia",
      message: "a crédité 1 240 pièces sur votre solde",
      time: "5 décembre 2026 · 18:02",
      unread: false,
      folder: "archive",
      presence: "offline",
      initials: "W",
      tone: "bg-brand/20 text-secondary",
      actions: [],
    },
  ],
  en: [
    {
      id: "mythic",
      name: "Léa Morel",
      message: "pulled a mythic card",
      time: "7 December 2026 · 12:35",
      unread: true,
      folder: "inbox",
      presence: "online",
      initials: "LM",
      tone: "bg-brand/25 text-secondary",
      actions: [
        { label: "View", variant: "primary" },
        { label: "Profile", variant: "secondary" },
      ],
    },
    {
      id: "follow",
      name: "Inès Bernard",
      message: "followed you",
      time: "6 December 2026 · 9:12 PM",
      unread: true,
      folder: "following",
      presence: "away",
      initials: "IB",
      tone: "bg-accent/15 text-accent",
      actions: [{ label: "Follow back", variant: "secondary" }],
    },
    {
      id: "salon",
      name: "Hugo Martin",
      message: "wrote in the chat",
      time: "6 December 2026 · 8:56 PM",
      unread: false,
      folder: "inbox",
      presence: "offline",
      initials: "HM",
      tone: "bg-white/10 text-foreground",
      actions: [],
    },
    {
      id: "farm",
      name: "Wildia",
      message: "credited 1,240 coins to your balance",
      time: "5 December 2026 · 6:02 PM",
      unread: false,
      folder: "archive",
      presence: "offline",
      initials: "W",
      tone: "bg-brand/20 text-secondary",
      actions: [],
    },
  ],
};

const PRESENCE: Record<Presence, string> = {
  online: "bg-secondary",
  away: "bg-accent",
  offline: "bg-muted",
};

const TABS: Tab[] = ["all", "following", "archive"];

function inTab(notice: Notice, tab: Tab): boolean {
  if (tab === "archive") return notice.folder === "archive";
  if (notice.folder === "archive") return false;
  if (tab === "following") return notice.folder === "following";
  return true;
}

export function HeaderNotifications() {
  const t = useTranslations("Layout");
  const locale = useLocale() === "en" ? "en" : "fr";
  const { open, setOpen, rootRef } = useHeaderMenu();
  const panelId = "header-notifications-panel";
  const titleId = "header-notifications-title";
  const [tab, setTab] = useState<Tab>("all");
  const [readIds, setReadIds] = useState<ReadonlySet<string>>(() => new Set());
  const notices = NOTICES[locale];

  const visible = useMemo(
    () => notices.filter((notice) => inTab(notice, tab)),
    [notices, tab],
  );
  const unreadCount = notices.filter((notice) => notice.unread && !readIds.has(notice.id)).length;

  function markRead(id: string) {
    setReadIds((current) => new Set(current).add(id));
  }

  function markAllRead() {
    setReadIds(new Set(notices.map((notice) => notice.id)));
  }

  return (
    <div ref={rootRef} className="relative hidden self-center sm:block">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? panelId : undefined}
        aria-label={t("notifications")}
        onClick={() => setOpen((value) => !value)}
        className={`${headerControlClass} text-muted transition hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
      >
        <BellIcon />
        {unreadCount > 0 && (
          <span
            aria-hidden
            className="absolute right-1.5 top-1.5 size-2 rounded-full bg-accent ring-2 ring-background"
          />
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-labelledby={titleId}
          className={`${headerDropdownClass} w-[min(22.5rem,calc(100vw-2rem))]`}
        >
          <div className="flex items-center justify-between gap-3 px-4 pt-4">
            <h2 id={titleId} className="font-display text-lg font-semibold tracking-tight">
              {t("notifications")}
            </h2>
            <HeaderMenuClose label={t("close")} onClick={() => setOpen(false)} />
          </div>

          <div
            role="tablist"
            aria-label={t("notifications")}
            className="mt-3 flex gap-4 overflow-x-auto px-4"
          >
            {TABS.map((value) => {
              const selected = tab === value;
              const count = notices.filter((notice) => inTab(notice, value)).length;
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setTab(value)}
                  className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 pb-2.5 text-sm whitespace-nowrap transition ${
                    selected
                      ? "border-secondary font-semibold text-foreground"
                      : "border-transparent font-medium text-muted hover:text-white"
                  }`}
                >
                  {t(`notificationsMenu.tabs.${value}`)}
                  <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-muted">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <ul className="max-h-[22rem] space-y-0.5 overflow-y-auto px-2 py-2">
            {visible.length === 0 && (
              <li className="px-3 py-6 text-center text-sm text-muted">{t("notificationsMenu.empty")}</li>
            )}
            {visible.map((notice) => {
              const unread = notice.unread && !readIds.has(notice.id);
              return (
                <li key={notice.id} className="rounded-lg px-2 py-3 transition hover:bg-white/[0.04]">
                  <div className="flex gap-3">
                    <span className="relative shrink-0">
                      <span
                        className={`grid size-10 place-items-center rounded-full text-xs font-semibold ${notice.tone}`}
                      >
                        {notice.initials}
                      </span>
                      <span
                        aria-hidden
                        className={`absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-panel ${PRESENCE[notice.presence]}`}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-5">
                        <span className="font-semibold">{notice.name}</span>{" "}
                        <span className="text-muted">{notice.message}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-muted">{notice.time}</p>
                      {notice.actions.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {notice.actions.map((action) => (
                            <button
                              key={action.label}
                              type="button"
                              onClick={() => markRead(notice.id)}
                              className={
                                action.variant === "primary"
                                  ? "rounded-md bg-brand px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                                  : "rounded-md bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                              }
                            >
                              {action.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    {unread && <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" />}
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
            <button
              type="button"
              onClick={markAllRead}
              className="text-sm text-muted transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {t("notificationsMenu.markAllRead")}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md bg-brand px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {t("notificationsMenu.viewAll")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
