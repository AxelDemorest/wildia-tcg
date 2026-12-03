import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ContestForm } from "@/components/coming-soon/contest-form";
import { TiltCard } from "@/components/coming-soon/tilt-card";
import { TradingCard } from "@/components/cards/trading-card";
import { CONTEST } from "@/lib/contest/config";
import type { CatalogCard } from "@/lib/cards/types";
import { getCatalogCardBySlug } from "@/server/cards/queries";

type Props = { locale: string };

/** The prize card is configured in `lib/contest/config.ts`; a missing card never breaks the page. */
async function loadContestCard(locale: string): Promise<CatalogCard | null> {
  try {
    return await getCatalogCardBySlug(locale, CONTEST.cardSlug);
  } catch {
    return null;
  }
}

export async function ContestSection({ locale }: Props) {
  const t = await getTranslations("ComingSoon");
  const card = await loadContestCard(locale);
  return (
    <section aria-labelledby="contest-title" className="mt-8">
      <div
        className={`relative grid gap-4 overflow-hidden rounded-xl bg-[linear-gradient(115deg,#04211a_0%,#0b4a33_38%,#17684a_72%,#0a2a1f_100%)] p-4 sm:p-5 ${card ? "lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-6" : ""}`}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-brand/25 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-[#2fa876]/30 blur-3xl"
        />

        <div className="relative min-w-0 max-w-lg self-start">
          <h2
            id="contest-title"
            className="text-balance text-2xl font-bold leading-tight tracking-tight text-white"
          >
            {t("contestTitle")}
          </h2>
          <p className="mt-1 text-pretty text-sm leading-snug text-white/65">
            {t("contestLead")}
          </p>

          <div className="mt-3">
            <ContestForm />
          </div>

          <p className="mt-2 text-xs leading-snug text-white/65">
            {t.rich("contestNote", {
              link: (label) => (
                <Link
                  href="/legal/contest-privacy"
                  className="font-medium underline underline-offset-2 hover:text-white"
                >
                  {label}
                </Link>
              ),
            })}
          </p>
        </div>

        {card ? (
          <div className="relative flex justify-center self-center lg:justify-end">
            <TiltCard className="w-[clamp(8.25rem,18dvh,10.5rem)]">
              <TradingCard card={card} priorityImage />
            </TiltCard>
          </div>
        ) : null}
      </div>
    </section>
  );
}
