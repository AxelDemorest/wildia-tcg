"use client";

import { AmbiancePlayer } from "@/components/layout/ambiance-player";
import { usePlayerSession } from "@/components/layout/player-session";

/**
 * The ambiance track of the site, decided in the browser: the server render holds nothing of the
 * session, so the pages stay cacheable (docs/adr/0008). Once the session is read, a
 * visitor gets the player at once; a player gets it once their preference is read, unless they
 * asked to keep it off.
 */
export function SiteAmbiance() {
  const session = usePlayerSession();
  if (session.status === "loading") return null;
  if (session.status === "player" && session.muteAmbiance !== false) return null;
  return <AmbiancePlayer />;
}
