/** Zones of the site the tutorial walks through, in order. */
export const TUTORIAL_STEP_IDS = [
  "welcome",
  "catalog",
  "boosters",
  "coins",
  "collection",
  "farm",
  "profile",
  "salon",
] as const;

export type TutorialStepId = (typeof TUTORIAL_STEP_IDS)[number];

export type TutorialStep = {
  id: TutorialStepId;
  /** Path without locale, as next-intl's router expects. */
  href: string;
  /** `data-tour` value of the zone the modal explains. */
  target: string;
};

/**
 * The pages and zones of one run. A visitor has no classeur, farm banner, pièces or profil:
 * those steps stay on a public zone and use the guest wording.
 */
export function tutorialSteps(playerId: string | null): TutorialStep[] {
  return [
    { id: "welcome", href: "/", target: "welcome" },
    { id: "catalog", href: "/cards", target: "catalog" },
    { id: "boosters", href: "/boosters", target: "boosters" },
    {
      id: "coins",
      href: playerId ? "/" : "/#how-it-works",
      target: playerId ? "coins" : "how-it-works",
    },
    {
      id: "collection",
      href: playerId ? `/players/${playerId}/collection` : "/cards",
      target: playerId ? "collection" : "catalog",
    },
    {
      id: "farm",
      href: playerId ? `/players/${playerId}/collection` : "/#how-it-works",
      target: playerId ? "farm" : "how-it-works",
    },
    {
      id: "profile",
      href: playerId ? `/players/${playerId}/showcase` : "/",
      target: playerId ? "profile" : "welcome",
    },
    { id: "salon", href: "/", target: "salon" },
  ];
}

/** Paths where the tutorial waits: legal screens, auth, acceptance, révélation. */
export function tutorialMayStartOn(pathname: string): boolean {
  if (pathname === "/acceptance" || pathname.startsWith("/acceptance/")) return false;
  if (pathname === "/login" || pathname === "/signup") return false;
  if (pathname === "/legal" || pathname.startsWith("/legal/")) return false;
  if (pathname.startsWith("/boosters/opening")) return false;
  return true;
}

/** Whether `pathname` (no locale) is already the page of this step. Hash is ignored. */
export function tutorialStepIsOnPath(step: TutorialStep, pathname: string): boolean {
  const path = step.href.split("#")[0] || "/";
  if (path === "/") return pathname === "/" || pathname === "";
  return pathname === path || pathname.startsWith(`${path}/`);
}
