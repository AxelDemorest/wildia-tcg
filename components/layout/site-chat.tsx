import { getTranslations } from "next-intl/server";
import { SalonLiveFeed } from "@/components/chat/salon-live-feed";
import { Link } from "@/i18n/navigation";
import type { SalonLocale } from "@/lib/chat/salon";
import { getUser } from "@/server/auth/require-user";
import { listSalonEntries } from "@/server/chat/queries";

type Props = { locale: SalonLocale };

/** The salon of the interface locale: the latest messages, live, and the field to write for a signed-in player. */
export async function SiteChat({ locale }: Props) {
  const t = await getTranslations("Chat");
  const tProfile = await getTranslations("Profile");
  const tPull = await getTranslations("Chat.pull");
  const tRarity = await getTranslations("Catalog.rarity");
  const [entries, user] = await Promise.all([listSalonEntries(locale).catch(() => []), getUser()]);

  return (
    <aside
      aria-label={t("label")}
      className="relative flex h-full w-full flex-col overflow-hidden bg-[linear-gradient(180deg,rgb(14_26_22_/_0.5)_0%,rgb(8_14_12_/_0.28)_100%)]"
    >
      <span aria-hidden className="pointer-events-none absolute left-0 top-0 z-20 size-3.5 border-l-2 border-t-2 border-secondary" />
      <span aria-hidden className="pointer-events-none absolute right-0 top-0 z-20 size-3.5 border-r-2 border-t-2 border-secondary" />
      <span aria-hidden className="pointer-events-none absolute bottom-0 left-0 z-20 size-3.5 border-b-2 border-l-2 border-secondary" />
      <span aria-hidden className="pointer-events-none absolute bottom-0 right-0 z-20 size-3.5 border-b-2 border-r-2 border-secondary" />

      <header className="relative z-10 shrink-0 px-6 pb-3.5 pt-4">
        <h2 className="text-center font-display text-[0.95rem] font-extrabold uppercase leading-none text-white [text-shadow:0_2px_0_rgb(0_0_0_/_0.45),0_8px_18px_rgb(0_0_0_/_0.35)]">
          {t("title")}
        </h2>
        <span
          aria-hidden
          className="mx-auto mt-3 block h-px w-2/3 bg-[linear-gradient(90deg,transparent,rgb(79_214_156_/_0.9),transparent)]"
        />
      </header>

      <SalonLiveFeed
        key={locale}
        locale={locale}
        initialEntries={entries}
        anonymousName={tProfile("anonymousName")}
        feedLabel={t("feedLabel")}
        pullLabels={{
          title: tPull("title", { rarity: tRarity("mythic") }),
          quantity: tPull.raw("quantity"),
          perHour: tPull("perHour"),
        }}
        composer={
          user
            ? {
                placeholder: t("placeholder"),
                sendLabel: t("send"),
                errors: {
                  empty: t("error.empty"),
                  too_long: t("error.too_long"),
                  invalid_chars: t("error.invalid_chars"),
                  invalid: t("error.invalid"),
                  unauthenticated: t("error.unauthenticated"),
                  rate_limited: t("error.rate_limited"),
                  failed: t("error.failed"),
                },
              }
            : null
        }
      >
        <Link
          href={{ pathname: "/login", query: { returnTo: `/${locale}` } }}
          className="block rounded-md bg-black/45 px-3 py-2.5 text-center text-xs font-semibold text-brand shadow-[inset_0_0_0_1px_rgb(79_214_156_/_0.28)] hover:underline"
        >
          {t("loginToWrite")}
        </Link>
      </SalonLiveFeed>
    </aside>
  );
}
