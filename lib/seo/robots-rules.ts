import { routing } from "@/i18n/routing";

const PRIVATE_SEGMENTS = [
  "admin",
  "login",
  "signup",
  "connexion",
  "inscription",
  "acceptance",
  "maintenance",
  "auth",
  "dev",
  "players",
] as const;

/**
 * Paths crawlers should skip. Coming-soon stays allowed so Google can recrawl it and
 * see the noindex (mode on) or the redirect to the home page (mode off).
 */
export function robotsDisallowPaths(): string[] {
  const paths = ["/admin", "/login", "/signup", "/connexion", "/inscription"];
  for (const locale of routing.locales) {
    for (const segment of PRIVATE_SEGMENTS) {
      paths.push(`/${locale}/${segment}`);
    }
    paths.push(`/${locale}/boosters/opening`);
  }
  return paths;
}
