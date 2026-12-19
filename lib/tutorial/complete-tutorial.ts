export type CompleteTutorialDeps = {
  getUser: () => Promise<{ id: string } | null>;
  complete: (userId: string) => Promise<void>;
  logError: (error: unknown) => void;
};

export type CompleteTutorialOutcome =
  | { ok: true }
  | { ok: false; error: "unauthenticated" | "failed" };

/** Marks the signed-in player's tutorial as done. A visitor has nothing to record. */
export async function runCompleteTutorial(
  deps: CompleteTutorialDeps,
): Promise<CompleteTutorialOutcome> {
  const user = await deps.getUser();
  if (!user) return { ok: false, error: "unauthenticated" };

  try {
    await deps.complete(user.id);
  } catch (error) {
    deps.logError(error);
    return { ok: false, error: "failed" };
  }
  return { ok: true };
}
