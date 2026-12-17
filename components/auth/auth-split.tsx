import type { ReactNode } from "react";
import { CardCarouselWallSection } from "@/components/coming-soon/card-carousel-wall-section";

type Props = {
  locale: string;
  children: ReactNode;
};

/**
 * The sign-in pages, full screen: the form on the left, the coming-soon card wall on the right.
 * These routes sit outside the site layout, so the header, stats bar and footer are not rendered.
 */
export function AuthSplit({ locale, children }: Props) {
  return (
    <div data-auth-screen className="flex h-dvh w-full overflow-hidden bg-background">
      <section className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-y-auto px-6 py-10">
        {children}
      </section>
      <CardCarouselWallSection locale={locale} />
    </div>
  );
}
