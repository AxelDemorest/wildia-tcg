import { describe, expect, it } from "vitest";
import {
  TUTORIAL_STEP_IDS,
  tutorialMayStartOn,
  tutorialStepIsOnPath,
  tutorialSteps,
} from "./steps";

describe("tutorialSteps", () => {
  it("walks a signed-in player through home, catalogue, boosters, pièces, classeur, farm, profil and salon", () => {
    expect(tutorialSteps("player-1").map((step) => step.id)).toEqual([...TUTORIAL_STEP_IDS]);
    expect(tutorialSteps("player-1")).toEqual([
      { id: "welcome", href: "/", target: "welcome" },
      { id: "catalog", href: "/cards", target: "catalog" },
      { id: "boosters", href: "/boosters", target: "boosters" },
      { id: "coins", href: "/", target: "coins" },
      { id: "collection", href: "/players/player-1/collection", target: "collection" },
      { id: "farm", href: "/players/player-1/collection", target: "farm" },
      { id: "profile", href: "/players/player-1/showcase", target: "profile" },
      { id: "salon", href: "/", target: "salon" },
    ]);
  });

  it("keeps a visitor on public zones, without a classeur or profil of their own", () => {
    expect(tutorialSteps(null)).toEqual([
      { id: "welcome", href: "/", target: "welcome" },
      { id: "catalog", href: "/cards", target: "catalog" },
      { id: "boosters", href: "/boosters", target: "boosters" },
      { id: "coins", href: "/#how-it-works", target: "how-it-works" },
      { id: "collection", href: "/cards", target: "catalog" },
      { id: "farm", href: "/#how-it-works", target: "how-it-works" },
      { id: "profile", href: "/", target: "welcome" },
      { id: "salon", href: "/", target: "salon" },
    ]);
  });
});

describe("tutorialMayStartOn", () => {
  it.each(["/", "/cards", "/boosters", "/players/p-1/collection"])(
    "allows the tutorial on %s",
    (pathname) => {
      expect(tutorialMayStartOn(pathname)).toBe(true);
    },
  );

  it.each([
    "/acceptance",
    "/login",
    "/signup",
    "/legal/terms",
    "/boosters/opening/draw-1",
  ])("holds the tutorial off %s", (pathname) => {
    expect(tutorialMayStartOn(pathname)).toBe(false);
  });
});

describe("tutorialStepIsOnPath", () => {
  it("treats / and the empty path as the home of the welcome step", () => {
    const [welcome] = tutorialSteps(null);
    expect(tutorialStepIsOnPath(welcome, "/")).toBe(true);
    expect(tutorialStepIsOnPath(welcome, "")).toBe(true);
    expect(tutorialStepIsOnPath(welcome, "/cards")).toBe(false);
  });

  it("matches a nested path of the same zone, and ignores a hash on the href", () => {
    const coins = tutorialSteps(null)[3];
    expect(tutorialStepIsOnPath(coins, "/")).toBe(true);
    const collection = tutorialSteps("player-1")[4];
    expect(tutorialStepIsOnPath(collection, "/players/player-1/collection")).toBe(true);
  });
});
