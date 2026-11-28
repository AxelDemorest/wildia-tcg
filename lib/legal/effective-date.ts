import type { AppLocale } from "@/i18n/routing";

/** Writes a `YYYY-MM-DD` date as a long date in the locale, whatever the machine's time zone. */
export function formatEffectiveDate(date: string, locale: AppLocale): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}
