import type { ReactNode } from "react";
import { CardCarouselWallSection } from "@/components/coming-soon/card-carousel-wall-section";

type Props = {
  locale: string;
  children: ReactNode;
  /** The login card is narrow, so its wall can take more of the screen than the sign-up's. */
  wideWall?: boolean;
};

/**
 * The sign-in pages, full screen: the form on the left, the coming-soon card wall on the right.
 * These routes sit outside the site layout, so the header, stats bar and footer are not rendered.
 * From `md`, the wall is wider than the form so the cards read larger.
 */
export function AuthSplit({ locale, children, wideWall = false }: Props) {
  return (
    <div
      data-auth-screen
      data-auth-wide-wall={wideWall ? "" : undefined}
      className="flex min-h-0 w-full flex-1 overflow-hidden bg-background"
    >
      <main className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-y-auto px-6 py-10">
        {children}
      </main>
      <CardCarouselWallSection locale={locale} />
    </div>
  );
}
