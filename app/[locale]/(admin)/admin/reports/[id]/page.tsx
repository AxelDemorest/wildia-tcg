import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ResolveCardReportForm } from "@/components/admin/resolve-card-report-form";
import { Link } from "@/i18n/navigation";
import { formatAdminDateTime } from "@/lib/admin/admin-dates";
import type { CardReportStatus } from "@/lib/admin/card-reports";
import { CARD_REPORT_REASONS, type CardReportReason } from "@/lib/cards/card-report";
import { knownLocaleOrDefault } from "@/lib/auth/return-to";
import { loadCardReport } from "@/server/admin/card-reports";
import { requireStaff } from "@/server/auth/require-staff";
import { staffPageMetadata } from "@/server/auth/staff-metadata";

type Props = {
  params: Promise<{ locale: string; id: string }>;
};

const statusClass: Record<CardReportStatus, string> = {
  open: "bg-admin-moderator-soft text-admin-moderator",
  resolved: "bg-admin-brand-soft text-brand-strong",
  rejected: "bg-admin-neutral-soft text-admin-text",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return staffPageMetadata(locale, "reports");
}

export default async function AdminReportPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const session = await requireStaff(locale, `/${locale}/admin/reports/${id}`);
  const loaded = await loadCardReport(session, id, locale);
  const t = await getTranslations("Admin.reports");
  const catalog = await getTranslations("Catalog");
  const appLocale = knownLocaleOrDefault(locale);

  if (loaded.kind !== "report") {
    return (
      <div className="flex flex-col gap-4">
        <Link href="/admin/reports" className="text-sm font-medium text-brand-strong">
          {t("detail.back")}
        </Link>
        <p className="rounded-xl border border-admin-line bg-white p-4">
          {loaded.kind === "failed" ? t("loadFailed") : t("detail.notFound")}
        </p>
      </div>
    );
  }

  const report = loaded.report;
  const reason = Object.fromEntries(
    CARD_REPORT_REASONS.map((code) => [code, catalog(`report.reasons.${code}`)]),
  ) as Record<CardReportReason, string>;

  return (
    <div className="flex max-w-3xl flex-col gap-4 lg:gap-5">
      <Link href="/admin/reports" className="w-fit text-sm font-medium text-brand-strong">
        {t("detail.back")}
      </Link>
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl/8 font-semibold text-admin-ink lg:text-[28px]/9">
          {report.cardName}
        </h1>
        <span
          className={`inline-flex h-[22px] items-center rounded-[6px] px-2 text-xs font-semibold ${statusClass[report.status]}`}
        >
          {t(`status.${report.status}`)}
        </span>
      </header>

      <section className="flex flex-col gap-4 rounded-xl border border-admin-line bg-white p-4 lg:p-5">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold text-admin-muted">{t("detail.player")}</dt>
            <dd className="mt-1 text-admin-ink">
              {report.playerName?.trim() || t("table.noPlayer")}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-admin-muted">{t("detail.createdAt")}</dt>
            <dd className="mt-1 text-admin-ink">
              {formatAdminDateTime(report.createdAt, appLocale)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-admin-muted">{t("detail.locale")}</dt>
            <dd className="mt-1 text-admin-ink">{report.locale.toUpperCase()}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-admin-muted">{t("detail.card")}</dt>
            <dd className="mt-1">
              {report.cardSlug ? (
                <Link
                  href={`/cards/${report.cardSlug}`}
                  className="font-medium text-brand-strong underline-offset-2 hover:underline"
                >
                  {t("detail.openCard")}
                </Link>
              ) : (
                <span className="text-admin-muted">{t("detail.missingCard")}</span>
              )}
            </dd>
          </div>
        </dl>

        <div>
          <h2 className="text-xs font-semibold text-admin-muted">{t("detail.reasons")}</h2>
          <ul className="mt-1 list-disc pl-5 text-admin-ink">
            {report.reasons.map((code) => (
              <li key={code}>{reason[code]}</li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-semibold text-admin-muted">{t("detail.comment")}</h2>
          <p className="mt-1 whitespace-pre-wrap text-admin-ink">
            {report.comment?.trim() || t("detail.noComment")}
          </p>
        </div>

        {report.status === "open" ? (
          <ResolveCardReportForm
            reportId={report.id}
            labels={{
              note: t("detail.note"),
              placeholder: t("detail.notePlaceholder"),
              submit: t("detail.resolve"),
              pending: t("detail.pending"),
              error: {
                forbidden: t("detail.error.forbidden"),
                invalid: t("detail.error.invalid"),
                not_found: t("detail.error.not_found"),
                already_closed: t("detail.error.already_closed"),
                failed: t("detail.error.failed"),
              },
            }}
          />
        ) : (
          <div>
            <h2 className="text-xs font-semibold text-admin-muted">{t("detail.note")}</h2>
            <p className="mt-1 whitespace-pre-wrap text-admin-ink">
              {report.internalNote?.trim() || t("detail.noNote")}
            </p>
            <p className="mt-3 text-sm text-admin-muted">
              {report.status === "resolved" ? t("detail.resolved") : t("detail.rejected")}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
