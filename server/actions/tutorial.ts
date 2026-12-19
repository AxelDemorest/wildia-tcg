"use server";

import { revalidatePath } from "next/cache";
import { runCompleteTutorial } from "@/lib/tutorial/complete-tutorial";
import { getUser } from "@/server/auth/require-user";
import { completePlayerTutorial } from "@/server/tutorial/progress";

/** Marks the signed-in player's tutorial as done, after they finish or skip it. */
export async function completeTutorialAction(): Promise<void> {
  const outcome = await runCompleteTutorial({
    getUser,
    complete: completePlayerTutorial,
    logError: (error) => console.error("Completing the tutorial failed.", error),
  });
  if (outcome.ok) revalidatePath("/", "layout");
}
