import type { BoosterSettings } from "@/lib/admin/booster-values";

type Deps = {
  readBoosters: () => Promise<BoosterSettings[]>;
  /** The number of emplacements per offer; without it the page does not state it. */
  readSlotCount?: () => Promise<number>;
  logError?: (message: string, error: unknown) => void;
};

export type DrawTransparency =
  | {
      kind: "ready";
      /** The active définitions de booster, in the boutique's order. */
      boosters: BoosterSettings[];
      slotCount: number | null;
    }
  | { kind: "failed" };

/**
 * What the public page shows from the active définitions. A read that fails, or throws before
 * returning a promise, gives `failed` and is logged: the page keeps its fixed text.
 */
export async function runLoadDrawTransparency(deps: Deps): Promise<DrawTransparency> {
  try {
    const [boosters, slotCount] = await Promise.all([
      deps.readBoosters(),
      deps.readSlotCount?.() ?? null,
    ]);
    return { kind: "ready", boosters, slotCount };
  } catch (error) {
    deps.logError?.("Draw transparency: reading the booster définitions failed.", error);
    return { kind: "failed" };
  }
}
