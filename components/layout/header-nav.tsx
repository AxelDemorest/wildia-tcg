"use client";

import type { ReactNode } from "react";
import { usePlayerSession } from "@/components/layout/player-session";
import { SiteNavPills, type SiteNavItem } from "@/components/layout/site-nav-pills";

type Props = {
  items: SiteNavItem[];
  label: string;
  collectionLabel: string;
  collectionIcon: ReactNode;
};

/** The navigation pills, with the player's collection once the browser knows who they are. */
export function HeaderNav({ items, label, collectionLabel, collectionIcon }: Props) {
  const session = usePlayerSession();
  const collection: SiteNavItem[] =
    session.status === "player"
      ? [
          {
            href: `/players/${session.userId}/collection`,
            label: collectionLabel,
            icon: collectionIcon,
          },
        ]
      : [];

  return <SiteNavPills items={[...items, ...collection]} label={label} />;
}
