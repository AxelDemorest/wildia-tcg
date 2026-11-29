import type { AppLocale } from "@/i18n/routing";
import { formatShare } from "@/lib/admin/booster-shares";

/** Under this share, `formatShare` rounds a chance that exists down to 0 %. */
const SMALLEST_SHOWN_SHARE = 0.0005;

/**
 * `part` out of `total` as `formatShare` writes it, except that a chance that exists but would
 * round to 0 % reads « < 0,1 % » (en "< 0.1%"): only a real zero is written 0 %. The smallest
 * shown share goes through `formatShare` too, so the space before « % » is the locale's own.
 */
export function formatChance(part: number, total: number, locale: AppLocale): string {
  if (part > 0 && total > 0 && part / total < SMALLEST_SHOWN_SHARE) {
    return `< ${formatShare(SMALLEST_SHOWN_SHARE, 1, locale)}`;
  }
  return formatShare(part, total, locale);
}
