import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BrandLogo } from "@/components/layout/brand-logo";
import { BrandWordmark } from "@/components/layout/brand-wordmark";
import { isMaintenanceMode } from "@/lib/env";

type Props = { params: Promise<{ locale: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await connection();
  const { locale } = await params;
  if (!isMaintenanceMode()) return { title: { absolute: "Wildia TCG" } };
  const t = await getTranslations({ locale, namespace: "Maintenance" });
  return {
    title: { absolute: t("title") },
    description: t("description"),
    robots: { index: false, follow: false },
  };
}

export default async function MaintenancePage({ params }: Props) {
  await connection();
  if (!isMaintenanceMode()) notFound();

  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Maintenance");

  return (
    <main className="flex min-h-0 w-full flex-1 flex-col items-center justify-center overflow-hidden bg-background px-6">
      <div className="flex flex-col items-center text-center">
        <div className="flex items-center justify-center gap-1 [--logo-h:clamp(2.75rem,7dvh,4rem)]">
          <BrandLogo
            alt=""
            aria-hidden
            priority
            className="ml-[calc(var(--logo-h)*-0.16)] h-[var(--logo-h)] w-auto shrink-0"
          />
          <BrandWordmark size="xl" />
        </div>

        <p className="mt-10 whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-secondary sm:text-sm">
          {t("kicker")}
        </p>
        <h1 className="mt-3 whitespace-nowrap text-[clamp(1.75rem,4.6vw,3rem)] font-extrabold uppercase leading-[1.05] tracking-tight text-white [text-shadow:0_3px_0_rgb(0_0_0_/_0.25),0_6px_30px_rgb(0_0_0_/_0.35)]">
          {t("heading")}
        </h1>
        <p className="mt-3 whitespace-nowrap text-base leading-relaxed text-muted sm:text-lg">{t("body")}</p>
      </div>
    </main>
  );
}
