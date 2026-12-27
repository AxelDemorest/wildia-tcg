"use client";

import { usePlayerSession } from "@/components/layout/player-session";
import { FOOTER_LINK_CLASS } from "@/components/layout/footer-link-class";
import { Link } from "@/i18n/navigation";

type Props = {
  /** The player page the link leads to; the collection or the profile itself. */
  page: "collection" | "profile";
  label: string;
};

/** A footer link to one of the signed-in player's pages: nothing for a visitor. */
export function FooterPlayerLink({ page, label }: Props) {
  const session = usePlayerSession();
  if (session.status !== "player") return null;

  const href =
    page === "collection" ? `/players/${session.userId}/collection` : `/players/${session.userId}`;
  return (
    <li>
      <Link href={href} className={FOOTER_LINK_CLASS}>
        {label}
      </Link>
    </li>
  );
}
