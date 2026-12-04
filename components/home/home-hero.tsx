import Image, { type StaticImageData } from "next/image";
import { getTranslations } from "next-intl/server";
import heroForestAsset from "@/assets/brand/hero-forest.webp";
import heroThrowerAsset from "@/assets/brand/hero-thrower.webp";
import { ArrowRightIcon, BoosterIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { getUser } from "@/server/auth/require-user";

const heroForest = heroForestAsset as StaticImageData;
const heroThrower = heroThrowerAsset as StaticImageData;

export async function HomeHero() {
  const t = await getTranslations("Home");
  const user = await getUser();

  return (
    <section className="relative isolate overflow-hidden rounded-lg border border-white/[0.06] bg-[#04211a] lg:h-[23rem]">
      <Image
        src={heroForest}
        alt=""
        aria-hidden
        priority
        unoptimized
        className="pointer-events-none absolute inset-y-0 right-0 h-full w-auto max-w-none [mask-image:linear-gradient(90deg,transparent,black_30%)]"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(90deg,rgb(4_33_26_/_0.92)_0%,rgb(4_33_26_/_0.7)_35%,rgb(4_33_26_/_0.15)_60%,transparent_75%)]"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(120%_140%_at_50%_50%,transparent_55%,rgb(0_0_0_/_0.45)_100%)]"
      />
      <Image
        src={heroThrower}
        alt=""
        aria-hidden
        priority
        sizes="20rem"
        className="pointer-events-none absolute bottom-0 right-0 hidden h-full w-auto drop-shadow-[0_18px_30px_rgb(0_0_0_/_0.45)] lg:block"
      />

      <div className="relative z-10 flex flex-col justify-center px-6 pb-10 pt-10 sm:px-10 lg:h-full lg:py-0 lg:pl-12 lg:pr-[19rem]">
        <h1 className="max-w-[44rem] text-balance text-[2rem] font-extrabold uppercase leading-[1.02] tracking-tight text-white [text-shadow:0_3px_0_rgb(0_0_0_/_0.25),0_6px_30px_rgb(0_0_0_/_0.35)] sm:text-[2.6rem] xl:text-[2.9rem]">
          {t("heroTitle")}
        </h1>
        <p className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-white/75 sm:text-[0.95rem]">
          {t("heroSubtitle")}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href={user ? "/boosters" : "/signup"}
            className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-3 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255_/_0.18),0_10px_24px_-10px_rgb(0_0_0_/_0.6)] transition hover:bg-brand-strong"
          >
            <BoosterIcon />
            {user ? t("heroCtaBooster") : t("heroCtaJoin")}
          </Link>
          <Link
            href="/cards"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/20 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/25 hover:bg-black/30"
          >
            {t("heroReadMore")}
            <ArrowRightIcon />
          </Link>
        </div>
      </div>
    </section>
  );
}
