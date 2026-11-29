import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** What a player must know before opening a booster, with a link to the draw rules. */
export function ShopReminder() {
  const t = useTranslations("Boosters");
  return (
    <p className="text-pretty text-sm leading-relaxed text-muted">
      {t.rich("reminder", {
        link: (label) => (
          <Link
            href="/legal/draw-transparency"
            className="font-medium underline underline-offset-2 hover:text-foreground"
          >
            {label}
          </Link>
        ),
      })}
    </p>
  );
}
