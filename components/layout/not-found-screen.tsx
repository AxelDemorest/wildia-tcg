import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { BrandWordmark } from "@/components/layout/brand-wordmark";

type Props = {
  homeHref: string;
  kicker: string;
  heading: string;
  body: string;
  back: string;
};

/**
 * Full-screen 404 shared by every not-found entry point. It takes its texts as props because the
 * root one renders outside the next-intl provider.
 */
export function NotFoundScreen({ homeHref, kicker, heading, body, back }: Props) {
  return (
    <main className="flex min-h-0 w-full flex-1 flex-col items-center justify-center overflow-hidden bg-background px-6 py-12">
      <div className="flex flex-col items-center text-center">
        <Link
          href={homeHref}
          aria-label="Wildia TCG"
          className="flex items-center justify-center gap-1 rounded-md [--logo-h:clamp(2.75rem,7dvh,4rem)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-4 focus-visible:ring-offset-background"
        >
          <BrandLogo
            alt=""
            aria-hidden
            className="ml-[calc(var(--logo-h)*-0.16)] h-[var(--logo-h)] w-auto shrink-0"
          />
          <BrandWordmark size="xl" />
        </Link>

        <p
          aria-hidden
          className="mt-10 select-none bg-gradient-to-br from-secondary to-brand bg-clip-text text-[clamp(6rem,22vw,12rem)] font-extrabold leading-none tracking-tighter text-transparent"
        >
          404
        </p>

        <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-secondary sm:text-sm">
          {kicker}
        </p>
        <h1 className="mt-3 text-balance text-[clamp(1.5rem,4vw,2.25rem)] font-extrabold uppercase leading-[1.1] tracking-tight text-white [text-shadow:0_3px_0_rgb(0_0_0_/_0.25),0_6px_30px_rgb(0_0_0_/_0.35)]">
          {heading}
        </h1>
        <p className="mt-3 max-w-md text-pretty text-base leading-relaxed text-muted sm:text-lg">
          {body}
        </p>

        <Link
          href={homeHref}
          className="mt-8 inline-flex items-center justify-center rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {back}
        </Link>
      </div>
    </main>
  );
}
