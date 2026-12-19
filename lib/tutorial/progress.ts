/** A tutorial row as the holder reads it. No row: a compte created before the tutorial, already done. */
export type TutorialProgressRow = { completed_at: string | null } | null;

/** True only for a new compte whose tutorial is still waiting. */
export function tutorialIsPending(row: TutorialProgressRow): boolean {
  return row !== null && row.completed_at === null;
}
