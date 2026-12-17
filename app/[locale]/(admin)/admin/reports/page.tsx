import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountsPagination } from "@/components/admin/accounts-pagination";
import { CardReportsTable } from "@/components/admin/card-reports-table";
import type { AccountsPageQuery } from "@/lib/admin/accounts-pagination";
import { parsePage } from "@/lib/admin/accounts-query";
import { CARD_REPORTS_PAGE_SIZE } from "@/lib/admin/card-reports";
import { CARD_REPORT_REASONS, type CardReportReason } from "@/lib/cards/card-report";
import { formatCount } from "@/lib/admin/format-count";
import { knownLocaleOrDefault } from "@/lib/auth/return-to";
import { listCardReports } from "@/server/admin/card-reports";
import { requireStaff } from "@/server/auth/require-staff";
import { staffPageMetadata } from "@/server/auth/staff-metadata";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function reportsPageQuery(page: number): AccountsPageQuery {
  return page > 1 ? { page: String(page) } : {};
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return staffPageMetadata(locale, "reports");
}

export default async function AdminReportsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const path = `/${locale}/admin/reports`;
  const session = await requireStaff(locale, path);
  const page = parsePage((await searchParams).page);
  const list = await listCardReports(session, page, locale);

  if (list.kind === "redirect") {
    const query = new URLSearchParams(reportsPageQuery(list.page)).toString();
    redirect(query ? `${path}?${query}` : path);
  }

  const t = await getTranslations("Admin.reports");
  const catalog = await getTranslations("Catalog");
  const appLocale = knownLocaleOrDefault(locale);
  const reason = Object.fromEntries(
    CARD_REPORT_REASONS.map((code) => [code, catalog(`report.reasons.${code}`)]),
  ) as Record<CardReportReason, string>;

  const header = (
    <header className="flex flex-col gap-1">
      <h1 className="text-2xl/8 font-semibold text-admin-ink lg:text-[28px]/9">{t("title")}</h1>
      {list.kind === "page" && (
        <p className="text-admin-muted">
          {t("subtitle", { count: list.total, total: formatCount(list.total, appLocale) })}
        </p>
      )}
    </header>
  );

  if (list.kind === "failed") {
    return (
      <div className="flex flex-col gap-4 lg:gap-5">
        {header}
        <p className="rounded-xl border border-admin-line bg-white p-4">{t("loadFailed")}</p>
      </div>
    );
  }

  const from = list.total === 0 ? 0 : (list.page - 1) * CARD_REPORTS_PAGE_SIZE + 1;
  const to = Math.min(list.page * CARD_REPORTS_PAGE_SIZE, list.total);
  const range = {
    count: list.total,
    from: formatCount(from, appLocale),
    to: formatCount(to, appLocale),
    total: formatCount(list.total, appLocale),
  };
  const pages = {
    page: formatCount(list.page, appLocale),
    pageCount: formatCount(list.pageCount, appLocale),
  };

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      {header}
      <div className="overflow-hidden rounded-xl border border-admin-line bg-white">
        <CardReportsTable
          reports={list.reports}
          locale={appLocale}
          labels={{
            caption: t("table.caption"),
            card: t("table.card"),
            player: t("table.player"),
            reasons: t("table.reasons"),
            status: t("table.status"),
            createdAt: t("table.createdAt"),
            empty: t("table.empty"),
            noPlayer: t("table.noPlayer"),
            reason,
            statusLabel: {
              open: t("status.open"),
              resolved: t("status.resolved"),
              rejected: t("status.rejected"),
            },
          }}
        />
        {list.reports.length > 0 && (
          <AccountsPagination
            pathname="/admin/reports"
            previous={list.page > 1 ? reportsPageQuery(list.page - 1) : null}
            next={list.page < list.pageCount ? reportsPageQuery(list.page + 1) : null}
            labels={{
              range: t("pagination.range", range),
              page: t("pagination.page", pages),
              rangeAndPage: t("pagination.rangeAndPage", { ...range, ...pages }),
              previous: t("pagination.previous"),
              next: t("pagination.next"),
            }}
          />
        )}
      </div>
    </div>
  );
}
