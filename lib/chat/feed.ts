import type { SupabaseClient } from "@supabase/supabase-js";
import {
  mergeSalonEntries,
  parseSalonEntry,
  SALON_ENTRY_COLUMNS,
  SALON_FEED_LIMIT,
  type SalonEntry,
  type SalonLocale,
} from "@/lib/chat/salon";
import type { SendSalonMessageOutcome } from "@/lib/chat/send";

/** The latest entries of the salon of a locale, oldest first; the thread is public in lecture, so any client reads it. */
export async function fetchLatestSalonEntries(
  client: SupabaseClient,
  locale: SalonLocale,
): Promise<SalonEntry[]> {
  const { data, error } = await client
    .from("salon_messages")
    .select(SALON_ENTRY_COLUMNS)
    .eq("salon_locale", locale)
    .order("created_at", { ascending: false })
    .limit(SALON_FEED_LIMIT);

  if (error) throw new Error(error.message);

  return (data ?? []).flatMap((row) => parseSalonEntry(row, locale) ?? []).reverse();
}

/** The feed once the send action answered: the sent entry joins it; a refusal or no send leaves it as it is. */
export function entriesAfterSend(
  current: SalonEntry[],
  state: SendSalonMessageOutcome<SalonEntry> | null,
): SalonEntry[] {
  return state?.ok ? mergeSalonEntries(current, [state.entry]) : current;
}

export type RealtimeInsertAction =
  { action: "add"; entry: SalonEntry } | { action: "refetch" } | { action: "ignore" };

/**
 * What the live feed does with the raw row of a Realtime insert: a text of this locale is added;
 * a mythic pull of this locale is read again with the latest entries, as the raw row carries no
 * card; anything else is ignored.
 */
export function realtimeInsertAction(row: unknown, locale: SalonLocale): RealtimeInsertAction {
  const entry = parseSalonEntry(row, locale);
  if (entry) return { action: "add", entry };

  const isPullOfLocale =
    typeof row === "object" &&
    row !== null &&
    "salon_locale" in row &&
    row.salon_locale === locale &&
    "kind" in row &&
    row.kind === "mythic_pull";

  return isPullOfLocale ? { action: "refetch" } : { action: "ignore" };
}
