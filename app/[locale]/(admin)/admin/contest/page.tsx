import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountsPagination } from "@/components/admin/accounts-pagination";
import { ContestEntriesTable } from "@/components/admin/contest-entries-table";
import type { AccountsPageQuery } from "@/lib/admin/accounts-pagination";
import { parsePage } from "@/lib/admin/accounts-query";
import { CONTEST_ENTRIES_ROLE, CONTEST_PAGE_SIZE } from "@/lib/admin/contest-entries";
import { formatCount } from "@/lib/admin/format-count";
import { knownLocaleOrDefault } from "@/lib/auth/return-to";
import { listContestEntries } from "@/server/admin/list-contest-entries";
import { requireStaff } from "@/server/auth/require-staff";
import { staffPageMetadata } from "@/server/auth/staff-metadata";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** The query of a contest page: `page` only past page 1. */
function contestPageQuery(page: number): AccountsPageQuery {
  return page > 1 ? { page: String(page) } : {};
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return staffPageMetadata(locale, "contest");
}

export default async function AdminContestPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const path = `/${locale}/admin/contest`;
  const session = await requireStaff(locale, path, CONTEST_ENTRIES_ROLE);
  const page = parsePage((await searchParams).page);
  const list = await listContestEntries(session, page);

  // requireStaff has already sent any other rôle d’équipe away: the same outcome if one got here.
  if (list.kind === "forbidden") redirect(`/${locale}/admin`);
  if (list.kind === "redirect") {
    const query = new URLSearchParams(contestPageQuery(list.page)).toString();
    redirect(query ? `${path}?${query}` : path);
  }

  const t = await getTranslations("Admin.contest");
  const appLocale = knownLocaleOrDefault(locale);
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

  const from = (list.page - 1) * CONTEST_PAGE_SIZE + 1;
  const to = Math.min(list.page * CONTEST_PAGE_SIZE, list.total);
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
        <ContestEntriesTable
          entries={list.entries}
          locale={appLocale}
          labels={{
            caption: t("table.caption"),
            email: t("table.email"),
            enteredAt: t("table.enteredAt"),
            empty: t("table.empty"),
          }}
        />
        {list.entries.length > 0 && (
          <AccountsPagination
            pathname="/admin/contest"
            previous={list.page > 1 ? contestPageQuery(list.page - 1) : null}
            next={list.page < list.pageCount ? contestPageQuery(list.page + 1) : null}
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
