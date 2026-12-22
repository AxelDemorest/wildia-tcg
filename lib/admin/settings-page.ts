import type { BoosterField, BoosterSettings } from "@/lib/admin/booster-values";
import { COMING_SOON_SETTING, type SiteSetting } from "@/lib/admin/coming-soon-setting";
import { isPalierField, type PalierField } from "@/lib/admin/palier-values";
import { isEditableSetting, SETTINGS_ROLE, type EditableSetting } from "@/lib/admin/setting-values";
import type { StaffSession } from "@/lib/auth/staff-session";
import type { FarmPalier } from "@/lib/economy/farm-paliers";

/** How many changes the historique des paramètres shows, newest first, without pagination. */
export const SETTINGS_HISTORY_LIMIT = 20;

/**
 * A row of admin_setting_changes as the table holds it (snake_case, ISO date), for a value the
 * Paramètres page edits: the history is read for those values only.
 */
export type SettingChangeRecord = {
  id: number;
  scope: "economy_config" | "booster_definition" | "site_settings" | "farm_palier";
  /** The economy_config key, the booster's slug, the site_settings column, or the palier id. */
  target: string;
  /** The value of a booster définition or palier; null for an economy_config or site_settings value. */
  field: BoosterField | PalierField | null;
  /** JSON scalars: a number, a boolean, a palier name, or null for an unlimited rarity ceiling. */
  old_value: number | boolean | string | null;
  new_value: number | boolean | string | null;
  /** Null once the author's account is deleted. */
  author_id: string | null;
  changed_at: string;
  restored_from: number | null;
};

export type LoadSettingsDeps = {
  readValues: () => Promise<Record<EditableSetting, number>>;
  /** Whether coming-soon mode is on, read fresh. */
  readComingSoon: () => Promise<boolean>;
  /** Every booster définition, active or not, in sort_order. */
  readBoosters: () => Promise<BoosterSettings[]>;
  /** The six farm paliers, in id order. */
  readPaliers: () => Promise<FarmPalier[]>;
  /** The `limit` latest changes, newest first. */
  readHistory: (limit: number) => Promise<SettingChangeRecord[]>;
  /** The display name of each account, null for an account without one. */
  readAuthorNames: (ids: string[]) => Promise<Map<string, string | null>>;
};

export type SettingChangeAuthor = { kind: "member"; name: string | null } | { kind: "deleted" };

/**
 * What a change of the history is about: a setting, one value of a booster définition, or a
 * réglage du site.
 */
type SettingChangeSubject =
  | { setting: EditableSetting }
  | { booster: { slug: string; field: BoosterField } }
  | { site: SiteSetting }
  | { palier: { id: number; field: PalierField } };

/** A change of the history, as the page shows it. */
export type SettingChange = SettingChangeSubject & {
  id: number;
  before: number | boolean | string | null;
  after: number | boolean | string | null;
  author: SettingChangeAuthor;
  /** ISO date, written for the locale by the page. */
  changedAt: string;
  /** True for a change that put back the old value of another row. */
  isRestore: boolean;
};

/**
 * The Paramètres page's data; a failed read (logged by the server) or a rôle d’équipe other than
 * super administrateur gets none of it.
 */
export type SettingsPage =
  | {
      kind: "loaded";
      values: Record<EditableSetting, number>;
      comingSoon: boolean;
      boosters: BoosterSettings[];
      paliers: FarmPalier[];
      history: SettingChange[];
    }
  | { kind: "failed" }
  | { kind: "forbidden" };

function authorOf(authorId: string | null, names: Map<string, string | null>): SettingChangeAuthor {
  if (authorId === null) return { kind: "deleted" };
  return { kind: "member", name: names.get(authorId) ?? null };
}

/**
 * A booster's row names its field; an economy_config or site_settings row has none. Null for a
 * key this page does not edit.
 */
function subjectOf({ scope, target, field }: SettingChangeRecord): SettingChangeSubject | null {
  if (scope === "site_settings") return target === COMING_SOON_SETTING ? { site: target } : null;
  if (scope === "farm_palier" && isPalierField(field) && /^\d+$/.test(target)) {
    return { palier: { id: Number(target), field } };
  }
  if (field !== null && scope === "booster_definition") {
    return { booster: { slug: target, field: field as BoosterField } };
  }
  return isEditableSetting(target) ? { setting: target } : null;
}

/**
 * The Paramètres page's data for a super administrateur: the current values, coming-soon mode, the
 * booster définitions and the latest changes with their authors' names. Another rôle d’équipe reads
 * nothing. Dependencies are injected so it runs without Next nor Supabase.
 */
export async function runLoadSettings(
  session: StaffSession,
  deps: LoadSettingsDeps,
): Promise<SettingsPage> {
  if (session.role !== SETTINGS_ROLE) return { kind: "forbidden" };

  try {
    const [values, comingSoon, boosters, paliers, records] = await Promise.all([
      deps.readValues(),
      deps.readComingSoon(),
      deps.readBoosters(),
      deps.readPaliers(),
      deps.readHistory(SETTINGS_HISTORY_LIMIT),
    ]);
    const authorIds = [...new Set(records.flatMap((record) => record.author_id ?? []))];
    const names =
      authorIds.length > 0
        ? await deps.readAuthorNames(authorIds)
        : new Map<string, string | null>();

    return {
      kind: "loaded",
      values,
      comingSoon,
      boosters,
      paliers,
      history: records.flatMap((record) => {
        const subject = subjectOf(record);
        if (!subject) return [];
        return {
          ...subject,
          id: record.id,
          before: record.old_value,
          after: record.new_value,
          author: authorOf(record.author_id, names),
          changedAt: record.changed_at,
          isRestore: record.restored_from !== null,
        };
      }),
    };
  } catch {
    return { kind: "failed" };
  }
}
