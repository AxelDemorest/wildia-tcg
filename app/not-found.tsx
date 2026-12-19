import type { Metadata } from "next";
import { NotFoundScreen } from "@/components/layout/not-found-screen";
import { googleSansFlex } from "@/app/fonts/google-sans-flex";
import { lexend } from "@/app/fonts/lexend";
import { routing } from "@/i18n/routing";
import fr from "@/messages/fr.json";
import "./globals.css";

export const metadata: Metadata = {
  title: `${fr.NotFound.title} · Wildia TCG`,
};

/** URLs outside any locale: the root layout renders no document, so this one does. */
export default function RootNotFound() {
  const t = fr.NotFound;

  return (
    <html
      lang={routing.defaultLocale}
      className={`${lexend.variable} ${googleSansFlex.variable} h-full bg-background antialiased`}
    >
      <body className="relative flex min-h-full flex-col bg-background text-foreground">
        <NotFoundScreen
          homeHref={`/${routing.defaultLocale}`}
          kicker={t.kicker}
          heading={t.heading}
          body={t.body}
          back={t.back}
        />
      </body>
    </html>
  );
}
