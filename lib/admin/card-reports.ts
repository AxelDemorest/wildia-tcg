import { z } from "zod";
import { routing } from "@/i18n/routing";
import type { StaffSession } from "@/lib/auth/staff-session";
import {
  CARD_REPORT_REASONS,
  type CardReportLocale,
  type CardReportReason,
} from "@/lib/cards/card-report";

/** Reports on one page of the liste des signalements. */
export const CARD_REPORTS_PAGE_SIZE = 50;

/** Internal note stored when a report is marked traité, in Unicode code points. */
export const CARD_REPORT_NOTE_MAX = 2000;

const CARD_REPORT_STATUSES = ["open", "resolved", "rejected"] as const;

export type CardReportStatus = (typeof CARD_REPORT_STATUSES)[number];

/** One row as the service role reads it, before the page drops anything it cannot show. */
export type CardReportListRecord = {
  id: string;
  created_at: string;
  card_slug: string;
  card_name: string;
  player_name: string | null;
  reasons: unknown;
  comment: string | null;
  locale: string;
  status: string;
};

export type CardReportDetailRecord = CardReportListRecord & {
  internal_note: string | null;
};

/** One signalement, as the list shows it. */
export type CardReportRow = {
  id: string;
  createdAt: string;
  cardSlug: string;
  cardName: string;
  playerName: string | null;
  reasons: CardReportReason[];
  comment: string | null;
  locale: CardReportLocale;
  status: CardReportStatus;
};

export type CardReportDetail = CardReportRow & {
  internalNote: string | null;
};

export type CardReportsPage = {
  kind: "page";
  total: number;
  page: number;
  pageCount: number;
  reports: CardReportRow[];
};

/**
 * A page of the liste des signalements; past the last page, the last page to go to instead; or a
 * failed read, which `fetchReports` logs before it throws.
 */
export type CardReportsResult =
  CardReportsPage | { kind: "redirect"; page: number } | { kind: "failed" };

export type CardReportLoadResult =
  { kind: "report"; report: CardReportDetail } | { kind: "not_found" } | { kind: "failed" };

export type ResolveCardReportResult =
  | { ok: true }
  | { ok: false; error: "forbidden" | "invalid" | "not_found" | "already_closed" | "failed" };

export type CardReportsRequest = { limit: number; offset: number };

export type CardReportsPayload = { total: number; reports: CardReportListRecord[] };

export type ResolveCardReportWrite = "resolved" | "missing" | "closed";

function codePoints(value: string): number {
  return Array.from(value).length;
}

const resolveNoteSchema = z
  .string()
  .trim()
  .refine((value) => codePoints(value) <= CARD_REPORT_NOTE_MAX, "too_long")
  .transform((value) => (value.length === 0 ? null : value));

export const resolveCardReportInputSchema = z.object({
  id: z.string().uuid(),
  note: resolveNoteSchema,
});

/** The report queue of each locale: the only cached pages a resolution changes. */
export function pathsRevalidatedAfterResolve(): string[] {
  return routing.locales.map((locale) => `/${locale}/admin/reports`);
}

/** How many pages `total` reports fill. An empty list still has its page 1. */
export function cardReportsPageCount(total: number): number {
  return Math.max(1, Math.ceil(total / CARD_REPORTS_PAGE_SIZE));
}

function knownReasons(value: unknown): CardReportReason[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const reasons: CardReportReason[] = [];
  for (const item of value) {
    if (typeof item !== "string") return null;
    if (!CARD_REPORT_REASONS.includes(item as CardReportReason)) continue;
    if (!reasons.includes(item as CardReportReason)) reasons.push(item as CardReportReason);
  }
  return reasons.length > 0 ? reasons : null;
}

function knownStatus(value: string): CardReportStatus | null {
  return CARD_REPORT_STATUSES.includes(value as CardReportStatus)
    ? (value as CardReportStatus)
    : null;
}

function knownLocale(value: string): CardReportLocale | null {
  return value === "fr" || value === "en" ? value : null;
}

function toRow(record: CardReportListRecord): CardReportRow | null {
  const reasons = knownReasons(record.reasons);
  const status = knownStatus(record.status);
  const locale = knownLocale(record.locale);
  if (!reasons || !status || !locale) return null;
  return {
    id: record.id,
    createdAt: record.created_at,
    cardSlug: record.card_slug,
    cardName: record.card_name,
    playerName: record.player_name,
    reasons,
    comment: record.comment,
    locale,
    status,
  };
}

/**
 * One page of every signalement, newest first, for any membre équipe. A row the page cannot show
 * (unknown status, locale or reasons) is left out; the total stays the count from the database.
 */
export async function runListCardReports(
  _session: StaffSession,
  page: number,
  deps: { fetchReports: (request: CardReportsRequest) => Promise<CardReportsPayload> },
): Promise<CardReportsResult> {
  const payload = await deps
    .fetchReports({
      limit: CARD_REPORTS_PAGE_SIZE,
      offset: (page - 1) * CARD_REPORTS_PAGE_SIZE,
    })
    .catch(() => null);
  if (!payload) return { kind: "failed" };

  const pageCount = cardReportsPageCount(payload.total);
  if (page > pageCount) return { kind: "redirect", page: pageCount };

  return {
    kind: "page",
    total: payload.total,
    page,
    pageCount,
    reports: payload.reports.flatMap((record) => {
      const row = toRow(record);
      return row ? [row] : [];
    }),
  };
}

/**
 * One signalement for any membre équipe. An id that is not a UUID is missing, and nothing is read.
 */
export async function runLoadCardReport(
  _session: StaffSession,
  id: string,
  deps: { fetchReport: (id: string) => Promise<CardReportDetailRecord | null> },
): Promise<CardReportLoadResult> {
  if (!z.string().uuid().safeParse(id).success) return { kind: "not_found" };

  const record = await deps.fetchReport(id).catch(() => undefined);
  if (record === undefined) return { kind: "failed" };
  if (!record) return { kind: "not_found" };

  const row = toRow(record);
  if (!row) return { kind: "not_found" };
  return { kind: "report", report: { ...row, internalNote: record.internal_note } };
}

/**
 * Marks one open signalement traité. The session is read again: the page guard does not cover an
 * action. A blank note is stored as null. Nothing is written when the member is missing, the
 * input is refused, or the row is already closed.
 */
export async function runResolveCardReport(
  input: { id: unknown; note: unknown },
  deps: {
    getSession: () => Promise<StaffSession | null>;
    resolve: (id: string, note: string | null) => Promise<ResolveCardReportWrite>;
    refresh: () => void;
  },
): Promise<ResolveCardReportResult> {
  const session = await deps.getSession();
  if (!session) return { ok: false, error: "forbidden" };

  const parsed = resolveCardReportInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const written = await deps.resolve(parsed.data.id, parsed.data.note).catch(() => null);
  if (!written) return { ok: false, error: "failed" };
  if (written === "missing") return { ok: false, error: "not_found" };
  if (written === "closed") return { ok: false, error: "already_closed" };

  deps.refresh();
  return { ok: true };
}
