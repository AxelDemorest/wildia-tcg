import { Link } from "@/i18n/navigation";
import { formatAdminDateTime } from "@/lib/admin/admin-dates";
import type { CardReportRow, CardReportStatus } from "@/lib/admin/card-reports";
import type { CardReportReason } from "@/lib/cards/card-report";
import type { AppLocale } from "@/i18n/routing";

export type CardReportsTableLabels = {
  caption: string;
  card: string;
  player: string;
  reasons: string;
  status: string;
  createdAt: string;
  empty: string;
  noPlayer: string;
  reason: Record<CardReportReason, string>;
  statusLabel: Record<CardReportStatus, string>;
};

type Props = {
  reports: CardReportRow[];
  locale: AppLocale;
  labels: CardReportsTableLabels;
};

const head =
  "h-11 border-b border-admin-line bg-admin-table-head px-3 text-left text-xs/4 font-semibold whitespace-nowrap";
const cell =
  "h-[52px] border-t border-admin-neutral-soft px-3 group-first:border-t-0 group-hover:bg-admin-row-hover";

const statusClass: Record<CardReportStatus, string> = {
  open: "bg-admin-moderator-soft text-admin-moderator",
  resolved: "bg-admin-brand-soft text-brand-strong",
  rejected: "bg-admin-neutral-soft text-admin-text",
};

/**
 * The liste des signalements, newest first. The card name opens that signalement.
 */
export function CardReportsTable({ reports, locale, labels }: Props) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full border-separate border-spacing-0">
        <caption className="sr-only">{labels.caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={`${head} text-admin-ink`}>
              {labels.card}
            </th>
            <th scope="col" className={`${head} text-admin-muted`}>
              {labels.player}
            </th>
            <th scope="col" className={`${head} text-admin-muted`}>
              {labels.reasons}
            </th>
            <th scope="col" className={`${head} text-admin-muted`}>
              {labels.status}
            </th>
            <th scope="col" aria-sort="descending" className={`${head} text-admin-ink`}>
              {labels.createdAt}
            </th>
          </tr>
        </thead>
        <tbody>
          {reports.length === 0 ? (
            <tr>
              <td colSpan={5} className="h-[52px] px-4 text-admin-muted">
                {labels.empty}
              </td>
            </tr>
          ) : (
            reports.map((report) => (
              <tr key={report.id} className="group">
                <td className={`${cell} font-medium text-admin-ink`}>
                  <Link
                    href={`/admin/reports/${report.id}`}
                    className="underline-offset-2 hover:underline"
                  >
                    {report.cardName}
                  </Link>
                </td>
                <td className={`${cell} text-admin-text`}>
                  {report.playerName?.trim() || labels.noPlayer}
                </td>
                <td className={`${cell} max-w-xs text-admin-muted`}>
                  {report.reasons.map((reason) => labels.reason[reason]).join(", ")}
                </td>
                <td className={cell}>
                  <span
                    className={`inline-flex h-[22px] items-center rounded-[6px] px-2 text-xs font-semibold ${statusClass[report.status]}`}
                  >
                    {labels.statusLabel[report.status]}
                  </span>
                </td>
                <td className={`${cell} whitespace-nowrap text-admin-muted`}>
                  {formatAdminDateTime(report.createdAt, locale)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
