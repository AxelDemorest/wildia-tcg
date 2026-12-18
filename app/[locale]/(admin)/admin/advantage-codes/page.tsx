import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdvantageCodeActiveButton } from "@/components/admin/advantage-code-active-button";
import { AdvantageCodeForm } from "@/components/admin/advantage-code-form";
import { ADVANTAGE_CODES_ROLE } from "@/lib/admin/advantage-codes";
import { formatAdminDateTime } from "@/lib/admin/admin-dates";
import { formatCount } from "@/lib/admin/format-count";
import { knownLocaleOrDefault } from "@/lib/auth/return-to";
import { listAdvantageCodes } from "@/server/admin/advantage-codes";
import { requireStaff } from "@/server/auth/require-staff";
import { staffPageMetadata } from "@/server/auth/staff-metadata";
import { listCatalogCards } from "@/server/cards/queries";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return staffPageMetadata(locale, "advantageCodes");
}

export default async function AdminAdvantageCodesPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const path = `/${locale}/admin/advantage-codes`;
  await requireStaff(locale, path, ADVANTAGE_CODES_ROLE);

  const t = await getTranslations("Admin.advantageCodes");
  const appLocale = knownLocaleOrDefault(locale);

  let codes: Awaited<ReturnType<typeof listAdvantageCodes>>;
  let cardOptions: { id: string; name: string }[];
  try {
    const [loaded, catalog] = await Promise.all([
      listAdvantageCodes(),
      listCatalogCards(locale, { includeUnobtainable: true }),
    ]);
    codes = loaded;
    cardOptions = catalog
      .map((card) => ({ id: card.id, name: card.name }))
      .sort((a, b) => a.name.localeCompare(b.name, appLocale));
  } catch (error) {
    console.error("Admin advantage codes: the list could not be loaded.", error);
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl/8 font-semibold text-admin-ink lg:text-[28px]/9">{t("title")}</h1>
        <p className="rounded-xl border border-admin-line bg-white p-4">{t("loadFailed")}</p>
      </div>
    );
  }

  const names = new Map(cardOptions.map((card) => [card.id, card.name]));

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl/8 font-semibold text-admin-ink lg:text-[28px]/9">{t("title")}</h1>
        <p className="text-admin-muted">{t("subtitle")}</p>
      </header>

      <AdvantageCodeForm
        cards={cardOptions}
        labels={{
          title: t("form.title"),
          help: t("form.help"),
          code: t("form.code"),
          codeHint: t("form.codeHint"),
          usage: t("form.usage"),
          usageSingle: t("form.usageSingle"),
          usagePerPlayer: t("form.usagePerPlayer"),
          reward: t("form.reward"),
          rewardCoins: t("form.rewardCoins"),
          rewardCards: t("form.rewardCards"),
          amount: t("form.amount"),
          amountUnit: t("form.amountUnit"),
          card: t("form.card"),
          quantity: t("form.quantity"),
          addCard: t("form.addCard"),
          removeCard: t("form.removeCard"),
          save: t("form.save"),
          saved: t("form.saved"),
          duplicate: t("form.duplicate"),
          unknownCard: t("form.unknownCard"),
          failed: t("form.failed"),
          codeInvalid: t("form.codeInvalid"),
          amountInvalid: t("form.amountInvalid"),
          cardsInvalid: t("form.cardsInvalid"),
          noCards: t("form.noCards"),
        }}
      />

      <div className="overflow-x-auto rounded-xl border border-admin-line bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <caption className="sr-only">{t("table.caption")}</caption>
          <thead className="border-b border-admin-line text-admin-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">{t("table.code")}</th>
              <th className="px-4 py-3 font-semibold">{t("table.reward")}</th>
              <th className="px-4 py-3 font-semibold">{t("table.usage")}</th>
              <th className="px-4 py-3 font-semibold">{t("table.redemptions")}</th>
              <th className="px-4 py-3 font-semibold">{t("table.state")}</th>
              <th className="px-4 py-3 font-semibold">{t("table.created")}</th>
              <th className="px-4 py-3 font-semibold">
                <span className="sr-only">{t("table.action")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {codes.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-admin-muted">
                  {t("table.empty")}
                </td>
              </tr>
            ) : (
              codes.map((code) => (
                <tr key={code.id} className="border-b border-admin-line last:border-b-0">
                  <td className="px-4 py-3 font-mono font-semibold text-admin-ink">{code.code}</td>
                  <td className="px-4 py-3 text-admin-ink">
                    {code.rewardKind === "coins"
                      ? t("table.coins", { amount: formatCount(code.coinAmount ?? 0, appLocale) })
                      : code.cards
                          .map((card) => {
                            const name = names.get(card.cardId) ?? t("table.unknownCard");
                            return `${name} ×${formatCount(card.quantity, appLocale)}`;
                          })
                          .join(", ")}
                  </td>
                  <td className="px-4 py-3 text-admin-ink">
                    {code.usage === "single" ? t("table.single") : t("table.perPlayer")}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-admin-ink">
                    {formatCount(code.redemptionCount, appLocale)}
                  </td>
                  <td className="px-4 py-3 text-admin-ink">
                    {code.active ? t("table.active") : t("table.inactive")}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-admin-muted">
                    {formatAdminDateTime(code.createdAt, appLocale)}
                  </td>
                  <td className="px-4 py-3">
                    <AdvantageCodeActiveButton
                      id={code.id}
                      active={code.active}
                      activate={t("table.activate")}
                      deactivate={t("table.deactivate")}
                      failed={t("table.updateFailed")}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
