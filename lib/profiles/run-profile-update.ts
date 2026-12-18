export type ProfileUpdateError =
  | "showcase_failed"
  | "showcase_not_owned"
  | "display_name_taken"
  | "display_name_required"
  | "failed";

export type ProfileUpdateOutcome = { ok: true } | { ok: false; message: ProfileUpdateError };

export type ProfileUpdateDeps = {
  /** Saves the profile, then the showcase. Throws Error(<code>) on a known refusal. */
  updateProfile: () => Promise<void>;
  /** Refreshes the pages that show the profile. */
  revalidate: () => void;
};

const REFUSALS = ["showcase_not_owned", "display_name_taken", "display_name_required"] as const;

/**
 * Runs one profile update and maps its refusals to a message.
 * Dependencies are injected so this runs without Next or Supabase.
 */
export async function runProfileUpdate(deps: ProfileUpdateDeps): Promise<ProfileUpdateOutcome> {
  try {
    await deps.updateProfile();
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "showcase_failed") {
      // The profile was saved before the showcase failed: the pages must show it.
      deps.revalidate();
      return { ok: false, message: "showcase_failed" };
    }
    return { ok: false, message: REFUSALS.find((refusal) => refusal === code) ?? "failed" };
  }

  deps.revalidate();
  return { ok: true };
}
