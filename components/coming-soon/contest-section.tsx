import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ContestForm } from "@/components/coming-soon/contest-form";
import { ContestPrizeCard } from "@/components/coming-soon/contest-prize-card";
import { TiltCard } from "@/components/coming-soon/tilt-card";

export async function ContestSection() {
  const t = await getTranslations("ComingSoon");
  return (
    <section aria-labelledby="contest-title" className="mt-8">
      <div className="grid gap-4 overflow-hidden rounded-xl bg-white/[0.04] p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-6">
        <div className="min-w-0 max-w-lg self-start">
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

        <div className="relative flex justify-center self-center lg:justify-end">
          <TiltCard className="w-[clamp(8.25rem,18dvh,10.5rem)]">
            <ContestPrizeCard />
          </TiltCard>
        </div>
      </div>
    </section>
  );
}
