"use server";

import { runCompleteTutorial } from "@/lib/tutorial/complete-tutorial";
import { getUser } from "@/server/auth/require-user";
import { completePlayerTutorial } from "@/server/tutorial/progress";

/** Marks the signed-in player's tutorial as done, after they finish or skip it. */
export async function completeTutorialAction(): Promise<void> {
  await runCompleteTutorial({
    getUser,
    complete: completePlayerTutorial,
    logError: (error) => console.error("Completing the tutorial failed.", error),
  });
}
