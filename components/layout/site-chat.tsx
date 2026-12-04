import { getTranslations } from "next-intl/server";
import { CardImage } from "@/components/cards/card-image";
import { CoinIcon, SendIcon } from "@/components/ui/icons";
import { compareRarity } from "@/lib/cards/rarity";
import type { CatalogCard } from "@/lib/cards/types";
import { listCatalogCards } from "@/server/cards/queries";

type Props = { locale: string };

const MESSAGE_KEYS = ["m1", "m2", "m3", "m4", "m5", "m6", "m7"] as const;

/** Where the rare-pull highlight sits in the message list. */
const PULL_POSITION = 3;

const AVATAR_GRADIENTS = [
  "from-emerald-400 to-teal-600",
  "from-sky-400 to-indigo-600",
  "from-amber-300 to-orange-600",
  "from-fuchsia-400 to-violet-600",
  "from-rose-400 to-red-600",
  "from-lime-300 to-emerald-600",
];

function pickShowcaseCard(cards: CatalogCard[]): CatalogCard | null {
  const withArt = cards.filter((card) => card.image_path);
  const sorted = [...withArt].sort((a, b) => compareRarity(b.rarity, a.rarity));
  return sorted[1] ?? sorted[0] ?? null;
}

function Avatar({ name, index }: { name: string; index: number }) {
  return (
    <span
      aria-hidden
      className={`grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br text-xs font-bold text-white shadow-[0_0_0_1px_rgb(79_214_156_/_0.35),0_4px_10px_-4px_rgb(0_0_0_/_0.8)] ${AVATAR_GRADIENTS[index % AVATAR_GRADIENTS.length]}`}
    >
      {name[0]?.toUpperCase()}
    </span>
  );
}

/** Visual-only player chat: messages are static placeholders until a real chat exists. */
export async function SiteChat({ locale }: Props) {
  const t = await getTranslations("Chat");
  const tRarity = await getTranslations("Catalog.rarity");
  const cards = await listCatalogCards(locale).catch(() => []);
  const showcase = pickShowcaseCard(cards);

  const messages = MESSAGE_KEYS.map((key, index) => (
    <li key={key} className="flex gap-2.5">
      <Avatar name={t(`${key}_user`)} index={index} />
      <div className="min-w-0">
        <p className="text-xs font-semibold text-white">{t(`${key}_user`)}</p>
        <p className="text-xs leading-snug text-muted">{t(`${key}_text`)}</p>
      </div>
    </li>
  ));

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

      <ul className="relative z-10 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-3 [mask-image:linear-gradient(180deg,transparent,black_6%,black_94%,transparent)] [scrollbar-width:thin]">
        {messages.slice(0, PULL_POSITION)}

        {showcase && (
          <li className="relative shrink-0 overflow-hidden rounded-md border border-amber-200/15 bg-[linear-gradient(120deg,#3b2205_0%,#7a4308_55%,#c47a12_100%)] p-3">
            <div aria-hidden className="absolute -right-6 -top-6 size-24 rounded-full bg-amber-300/30 blur-2xl" />
            <div className="relative flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Avatar name={t("pullUser")} index={3} />
                  {t("pullUser")}
                </p>
                <p className="mt-2 whitespace-nowrap text-[13px] font-extrabold uppercase text-amber-200">
                  {t("rarePull", { rarity: tRarity(showcase.rarity).toLowerCase() })}
                </p>
                <p className="truncate text-[11px] text-amber-100/80">{showcase.name}</p>
                <p className="mt-1.5 flex items-center gap-1 text-xs font-bold tabular-nums text-white">
                  <CoinIcon className="size-3.5" />+{(showcase.farm_rate_base * 3600).toFixed(1)} {t("perHour")}
                </p>
              </div>
              <span className="relative block h-[5.5rem] w-[3.7rem] shrink-0 rotate-6 overflow-hidden rounded-lg shadow-[0_10px_24px_-8px_rgb(0_0_0_/_0.8)] ring-2 ring-amber-200/80">
                <CardImage
                  slug={showcase.slug}
                  name={showcase.name}
                  imagePath={showcase.image_path}
                  focusX={showcase.image_focus_x}
                  focusY={showcase.image_focus_y}
                />
              </span>
            </div>
          </li>
        )}

        {messages.slice(PULL_POSITION)}
      </ul>

      <div className="relative z-10 shrink-0 px-3 pb-3.5 pt-1">
        <div className="flex items-center gap-2 rounded-md bg-black/45 px-2.5 py-1.5 shadow-[inset_0_0_0_1px_rgb(79_214_156_/_0.28),inset_0_10px_18px_rgb(0_0_0_/_0.45)]">
          <input
            type="text"
            disabled
            placeholder={t("placeholder")}
            aria-label={t("placeholder")}
            className="min-w-0 flex-1 bg-transparent px-1 py-1 text-xs text-white placeholder:text-muted disabled:cursor-not-allowed"
          />
          <button
            type="button"
            disabled
            aria-label={t("send")}
            className="grid size-7 place-items-center rounded-md bg-brand text-white shadow-[inset_0_1px_0_rgb(255_255_255_/_0.2),0_0_14px_rgb(26_125_82_/_0.65)] disabled:cursor-not-allowed"
          >
            <SendIcon />
          </button>
        </div>
      </div>
    </aside>
  );
}
