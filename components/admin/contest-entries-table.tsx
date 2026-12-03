import { AdminArrowDownIcon } from "@/components/admin/admin-icons";
import type { AppLocale } from "@/i18n/routing";
import { formatAdminDateTime } from "@/lib/admin/admin-dates";
import type { ContestEntry } from "@/lib/admin/contest-entries";

export type ContestEntriesTableLabels = {
  caption: string;
  email: string;
  enteredAt: string;
  /** The one row of a contest with no entry. */
  empty: string;
};

type Props = {
  entries: ContestEntry[];
  locale: AppLocale;
  labels: ContestEntriesTableLabels;
};

const head =
  "h-11 border-b border-admin-line bg-admin-table-head px-3 text-left text-xs/4 font-semibold whitespace-nowrap";
const cell =
  "h-[52px] border-t border-admin-neutral-soft px-3 group-first:border-t-0 group-hover:bg-admin-row-hover";

/**
 * The liste des inscrits of the active contest, newest first. Read-only. The address wraps so a
 * long one stays inside the page.
 */
export function ContestEntriesTable({ entries, locale, labels }: Props) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full border-separate border-spacing-0">
        <caption className="sr-only">{labels.caption}</caption>
        <thead>
          <tr>
            <th scope="col" className={`${head} text-admin-muted`}>
              {labels.email}
            </th>
            <th scope="col" aria-sort="descending" className={`${head} text-admin-ink`}>
              <span className="inline-flex items-center gap-1">
                {labels.enteredAt}
                <AdminArrowDownIcon className="size-3.5 max-lg:hidden" />
                <span aria-hidden className="lg:hidden">
                  ↓
                </span>
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.length === 0 ? (
            <tr>
              <td colSpan={2} className="h-[52px] px-4 text-admin-muted">
                {labels.empty}
              </td>
            </tr>
          ) : (
            entries.map((entry) => (
              <tr key={entry.id} className="group">
                <td className={`${cell} [overflow-wrap:anywhere]`}>{entry.email}</td>
                <td className={`${cell} whitespace-nowrap text-admin-muted`}>
                  {formatAdminDateTime(entry.createdAt, locale)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
