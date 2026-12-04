import Image, { type StaticImageData } from "next/image";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import heroForestAsset from "@/assets/brand/hero-forest.webp";
import { momoTrustDisplay } from "@/app/fonts/momo-trust-display";
import { TradingCard } from "@/components/cards/trading-card";
import { BrandLogo } from "@/components/layout/brand-logo";
import { BrandWordmark } from "@/components/layout/brand-wordmark";
import type { CardRarity } from "@/lib/cards/types";
import { listCatalogCards } from "@/server/cards/queries";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ a?: string; b?: string }>;
};

const heroForest = heroForestAsset as StaticImageData;

const BOKEH = [
  { top: "15%", left: "85%", size: 160, opacity: 0.12 },
  { top: "70%", left: "8%", size: 200, opacity: 0.1 },
  { top: "82%", left: "80%", size: 120, opacity: 0.12 },
  { top: "35%", left: "12%", size: 80, opacity: 0.16 },
  { top: "45%", left: "92%", size: 60, opacity: 0.18 },
];

function HatchedEdge({ className }: { className: string }) {
  return (
    <div
      aria-hidden
      className={`absolute inset-x-0 h-[14px] bg-[repeating-linear-gradient(135deg,#4fd69c_0_6px,#146443_6px_12px)] opacity-90 ${className}`}
    />
  );
}

/** Pre-opening promo artboard (1080×1080, TikTok), exported as a PNG by `scripts/brand/promo-preopening.mts`. */
export default async function PromoPage({ params, searchParams }: Props) {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const { locale } = await params;
  setRequestLocale(locale);
  const { a, b } = await searchParams;
  const cards = await listCatalogCards(locale);
  const pick = (slug: string | undefined, rarity: CardRarity) =>
    cards.find((c) => c.slug === slug) ?? cards.find((c) => c.rarity === rarity);
  const featured = [pick(a, "mythic"), pick(b, "epic")];

  return (
    <main className="grid min-h-dvh place-items-center bg-neutral-900">
      <div
        id="promo"
        className="relative isolate h-[1080px] w-[1080px] overflow-hidden bg-black text-white"
      >
        <Image
          src={heroForest}
          alt=""
          priority
          unoptimized
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-black/80" />
        <div className="absolute inset-0 bg-[radial-gradient(90%_90%_at_50%_45%,transparent_40%,rgb(0_0_0_/_0.7)_100%)]" />

        {BOKEH.map((dot, i) => (
          <span
            key={i}
            aria-hidden
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,#f5c04a_0%,transparent_70%)] blur-[2px]"
            style={{
              top: dot.top,
              left: dot.left,
              width: dot.size,
              height: dot.size,
              opacity: dot.opacity,
            }}
          />
        ))}

        <HatchedEdge className="top-0" />
        <HatchedEdge className="bottom-0" />

        <section className="absolute inset-x-0 top-[70px] z-10 flex flex-col items-center">
          <div className="flex items-center gap-2">
            <BrandLogo alt="" aria-hidden className="-ml-3 h-[96px] w-auto" />
            <BrandWordmark size="xl" className="!text-[72px]" />
          </div>
          <h1
            className={`${momoTrustDisplay.className} mt-3 text-center text-[112px] font-normal leading-[0.95] text-white [text-shadow:0_10px_30px_rgb(0_0_0_/_0.55)]`}
          >
            Pré-ouverture
          </h1>

          <div className="relative mt-8 w-[760px]">
            <span className="absolute -left-6 top-3 h-full w-12 bg-[#0f5b3c] [clip-path:polygon(0_0,100%_0,100%_100%,0_100%,35%_50%)]" />
            <span className="absolute -right-6 top-3 h-full w-12 bg-[#0f5b3c] [clip-path:polygon(0_0,100%_0,65%_50%,100%_100%,0_100%)]" />
            <div className="relative border-y-2 border-[#e9c46a] bg-gradient-to-r from-brand-strong via-brand to-brand-strong px-8 py-4 text-center shadow-[0_14px_30px_-10px_rgb(0_0_0_/_0.7)]">
              <p className="text-[36px] font-extrabold uppercase leading-none tracking-wide text-white">
                Vendredi 4 décembre 2026
              </p>
            </div>
          </div>
          <p className="mt-5 rounded-full border-2 border-[#e9c46a] bg-[#06201b] px-7 py-2 text-[40px] font-extrabold leading-none text-[#ffe7a3]">
            à 21h00
          </p>

          <div className="mt-10 flex items-end justify-center gap-14">
            {featured.map((card, i) =>
              card ? (
                <div
                  key={card.id}
                  className={`w-[270px] drop-shadow-[0_20px_30px_rgb(0_0_0_/_0.6)] ${i === 0 ? "-rotate-[5deg]" : "translate-y-2 rotate-[5deg]"}`}
                >
                  <TradingCard card={card} priorityImage />
                </div>
              ) : null,
            )}
          </div>
          <p className="mt-8 rounded-full bg-white px-5 py-1.5 text-[16px] font-bold uppercase tracking-wide text-ink shadow-md">
            Ouvre des boosters · Complète ta collection
          </p>
        </section>
      </div>
    </main>
  );
}
