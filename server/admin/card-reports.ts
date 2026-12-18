import "server-only";

import {
  runListCardReports,
  runLoadCardReport,
  type CardReportDetailRecord,
  type CardReportListRecord,
  type CardReportsPayload,
  type CardReportsRequest,
  type CardReportsResult,
  type CardReportLoadResult,
  type ResolveCardReportWrite,
} from "@/lib/admin/card-reports";
import type { StaffSession } from "@/lib/auth/staff-session";
import { createServiceClient } from "@/lib/supabase/admin";

type ReportRow = {
  id: string;
  created_at: string;
  card_id: string;
  user_id: string;
  reasons: unknown;
  comment: string | null;
  locale: string;
  status: string;
  internal_note?: string | null;
};

type CardJoin = {
  id: string;
  slug: string;
  card_translations: { locale: string; name: string }[] | null;
};

type ProfileJoin = { id: string; display_name: string | null };

function cardName(
  translations: { locale: string; name: string }[] | null,
  locale: string,
  slug: string,
): string {
  const rows = translations ?? [];
  return (
    rows.find((row) => row.locale === locale)?.name ??
    rows.find((row) => row.locale === "fr")?.name ??
    rows[0]?.name ??
    slug
  );
}

async function namesFor(rows: ReportRow[], locale: string) {
  const supabase = createServiceClient();
  const cardIds = [...new Set(rows.map((row) => row.card_id))];
  const userIds = [...new Set(rows.map((row) => row.user_id))];

  const cards = cardIds.length
    ? await supabase
        .from("cards")
        .select("id, slug, card_translations(locale, name)")
        .in("id", cardIds)
    : { data: [] as CardJoin[], error: null };
  const profiles = userIds.length
    ? await supabase.from("profiles").select("id, display_name").in("id", userIds)
    : { data: [] as ProfileJoin[], error: null };

  if (cards.error) throw new Error(cards.error.message);
  if (profiles.error) throw new Error(profiles.error.message);

  const cardById = new Map((cards.data ?? []).map((card) => [card.id, card as CardJoin]));
  const nameById = new Map(
    (profiles.data ?? []).map((profile) => [profile.id, profile.display_name]),
  );

  return { cardById, nameById, locale };
}

function toRecord(
  row: ReportRow,
  names: Awaited<ReturnType<typeof namesFor>>,
): CardReportListRecord {
  const card = names.cardById.get(row.card_id);
  const slug = card?.slug ?? "";
  return {
    id: row.id,
    created_at: row.created_at,
    card_slug: slug,
    card_name: card ? cardName(card.card_translations, names.locale, slug) : row.card_id,
    player_name: names.nameById.get(row.user_id) ?? null,
    reasons: row.reasons,
    comment: row.comment,
    locale: row.locale,
    status: row.status,
  };
}

async function fetchReports(
  request: CardReportsRequest,
  locale: string,
): Promise<CardReportsPayload> {
  const supabase = createServiceClient();
  const { data, error, count } = await supabase
    .from("card_reports")
    .select("id, created_at, card_id, user_id, reasons, comment, locale, status", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(request.offset, request.offset + request.limit - 1);

  if (error) throw new Error(error.message);
  if (count === null || !data) throw new Error("card reports count missing");

  const rows = data as ReportRow[];
  const names = await namesFor(rows, locale);
  return { total: count, reports: rows.map((row) => toRecord(row, names)) };
}

async function fetchReport(id: string, locale: string): Promise<CardReportDetailRecord | null> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("card_reports")
    .select("id, created_at, card_id, user_id, reasons, comment, locale, status, internal_note")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as ReportRow;
  const names = await namesFor([row], locale);
  return { ...toRecord(row, names), internal_note: row.internal_note ?? null };
}

/**
 * A page of the liste des signalements, newest first, read with the service role. The page calls
 * requireStaff first. Card names follow the admin locale, then French, then the slug.
 */
export function listCardReports(
  session: StaffSession,
  page: number,
  locale: string,
): Promise<CardReportsResult> {
  return runListCardReports(session, page, {
    fetchReports: (request) =>
      fetchReports(request, locale).catch((error: unknown) => {
        console.error("Admin reports: reading the list failed.", error);
        throw error;
      }),
  });
}

/** One signalement, read with the service role. A missing row is null. */
export function loadCardReport(
  session: StaffSession,
  id: string,
  locale: string,
): Promise<CardReportLoadResult> {
  return runLoadCardReport(session, id, {
    fetchReport: (reportId) =>
      fetchReport(reportId, locale).catch((error: unknown) => {
        console.error("Admin reports: reading one report failed.", error);
        throw error;
      }),
  });
}

/**
 * Sets one open signalement to traité and stores the note. A row that is not open is left as it
 * is: `closed` when it exists, `missing` when it does not.
 */
export async function resolveOpenCardReport(
  id: string,
  note: string | null,
): Promise<ResolveCardReportWrite> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("card_reports")
    .update({ status: "resolved", internal_note: note })
    .eq("id", id)
    .eq("status", "open")
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Admin reports: resolving a report failed.", error);
    throw new Error(error.message);
  }
  if (data) return "resolved";

  const existing = await supabase.from("card_reports").select("id").eq("id", id).maybeSingle();
  if (existing.error) {
    console.error("Admin reports: reading a report after a close failed.", existing.error);
    throw new Error(existing.error.message);
  }
  return existing.data ? "closed" : "missing";
}
