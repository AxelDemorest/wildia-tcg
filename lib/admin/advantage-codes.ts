import type { AdvantageCodeDraft, AdvantageCodeFieldErrors } from "@/lib/advantage/code";
import { parseAdvantageCodeDraft } from "@/lib/advantage/code";
import { writeThenRefresh } from "@/lib/admin/save-setting";
import type { StaffSession, TeamRole } from "@/lib/auth/staff-session";

/** The only rôle d’équipe that creates a Code avantage: it gives Pièces or Cartes. */
export const ADVANTAGE_CODES_ROLE: TeamRole = "super_admin";

export type CreateAdvantageCodeResult =
  | { ok: true }
  | { ok: false; error: "forbidden" | "duplicate" | "unknown_card" | "failed" }
  | { ok: false; error: "invalid"; fields: AdvantageCodeFieldErrors };

export type SetAdvantageCodeActiveResult =
  | { ok: true }
  | { ok: false; error: "forbidden" | "unknown" | "failed" };

/** `duplicate` or `unknown_card` when the write was refused for it; null for any other failure. */
export function advantageWriteRefusalOf(error: unknown): "duplicate_code" | "unknown_card" | null {
  if (!(error instanceof Error)) return null;
  if (error.message.includes("duplicate_code")) return "duplicate_code";
  if (error.message.includes("unknown_card")) return "unknown_card";
  return null;
}

export function advantageActiveRefusalOf(error: unknown): "unknown_code" | null {
  return error instanceof Error && error.message.includes("unknown_code") ? "unknown_code" : null;
}

export type CreateAdvantageCodeDeps = {
  /** The staff session read again by the action itself. */
  getSession: () => Promise<StaffSession | null>;
  /**
   * Writes the code. Throws when it fails, after logging it. A code that already exists throws
   * an Error whose message contains `duplicate_code`; a missing card, `unknown_card`.
   */
  writeCode: (draft: AdvantageCodeDraft, authorId: string) => Promise<void>;
  /** Renders the page again, so the new code is in the list. */
  refresh: () => void;
};

/**
 * Creates a Code avantage, for a super administrateur only. Dependencies are injected so it runs
 * without Next nor Supabase. The author is the session, never a field of the form.
 */
export async function runCreateAdvantageCode(
  form: {
    code: unknown;
    usage: unknown;
    rewardKind: unknown;
    coinAmount: unknown;
    cardIds: unknown;
    quantities: unknown;
  },
  deps: CreateAdvantageCodeDeps,
): Promise<CreateAdvantageCodeResult> {
  const session = await deps.getSession();
  if (session?.role !== ADVANTAGE_CODES_ROLE) return { ok: false, error: "forbidden" };

  const parsed = parseAdvantageCodeDraft(form);
  if (!parsed.ok) return { ok: false, error: "invalid", fields: parsed.fields };

  const written = await writeThenRefresh(
    () => deps.writeCode(parsed.draft, session.id),
    deps.refresh,
    advantageWriteRefusalOf,
  );
  if (written.ok) return { ok: true };
  if (written.error === "duplicate_code") return { ok: false, error: "duplicate" };
  if (written.error === "unknown_card") return { ok: false, error: "unknown_card" };
  return { ok: false, error: "failed" };
}

export type SetAdvantageCodeActiveDeps = {
  getSession: () => Promise<StaffSession | null>;
  /** Throws when the write fails. An unknown code throws an Error whose message contains `unknown_code`. */
  setActive: (id: string, active: boolean) => Promise<void>;
  refresh: () => void;
};

/** Turns a Code avantage on or off. An inactive code can no longer be activated. */
export async function runSetAdvantageCodeActive(
  form: { id: unknown; active: unknown },
  deps: SetAdvantageCodeActiveDeps,
): Promise<SetAdvantageCodeActiveResult> {
  const session = await deps.getSession();
  if (session?.role !== ADVANTAGE_CODES_ROLE) return { ok: false, error: "forbidden" };
  const id = form.id;
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) {
    return { ok: false, error: "unknown" };
  }
  if (form.active !== "true" && form.active !== "false") return { ok: false, error: "failed" };
  const active = form.active === "true";

  const written = await writeThenRefresh(
    () => deps.setActive(id, active),
    deps.refresh,
    advantageActiveRefusalOf,
  );
  if (written.ok) return { ok: true };
  if (written.error === "unknown_code") return { ok: false, error: "unknown" };
  return { ok: false, error: "failed" };
}
