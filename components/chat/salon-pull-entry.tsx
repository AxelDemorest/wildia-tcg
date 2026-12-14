import { SalonAvatar } from "@/components/chat/salon-avatar";
import { CardImage } from "@/components/cards/card-image";
import { CoinIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { formatFarmPerHour } from "@/lib/chat/farm-format";
import type { SalonLocale, SalonMythicEntry } from "@/lib/chat/salon";

/** The words of the block, read on the server; `quantity` keeps its `{count}` placeholder. */
export type SalonPullLabels = { title: string; quantity: string; perHour: string };

type Props = {
  entry: SalonMythicEntry;
  locale: SalonLocale;
  anonymousName: string;
  labels: SalonPullLabels;
};

/** The announcement of a mythic card drawn: who drew it, the species, the farm it brings, its picture. */
export function SalonPullEntry({ entry, locale, anonymousName, labels }: Props) {
  const name = entry.authorName ?? anonymousName;
  const { card, quantity } = entry;
  const farm = formatFarmPerHour(card.farmPerHour, quantity, locale);

  return (
    <li className="relative shrink-0 overflow-hidden rounded-md border border-amber-200/15 bg-[linear-gradient(120deg,#3b2205_0%,#7a4308_55%,#c47a12_100%)] p-3">
      <div
        aria-hidden
        className="absolute -right-6 -top-6 size-24 rounded-full bg-amber-300/30 blur-2xl"
      />
      <div className="relative flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
            <SalonAvatar
              authorId={entry.authorId}
              name={name}
              avatarUrl={entry.authorAvatarUrl}
              size="sm"
            />
            <Link href={`/players/${entry.authorId}`} className="min-w-0 truncate hover:underline">
              {name}
            </Link>
          </p>
          <p className="mt-2 whitespace-nowrap text-[13px] font-extrabold uppercase text-amber-200">
            {labels.title}
            {quantity > 1 && (
              <span className="ml-1.5 rounded-full bg-amber-200/90 px-1.5 py-px align-middle text-[11px] font-extrabold text-[#3b2205]">
                {labels.quantity.replace("{count}", String(quantity))}
              </span>
            )}
          </p>
          <p className="truncate text-[11px] text-amber-100/80">{card.name}</p>
          <p className="mt-1.5 flex items-center gap-1 text-xs font-bold tabular-nums text-white">
            <CoinIcon className="size-3.5" />+{farm} {labels.perHour}
          </p>
        </div>
        <span className="relative block h-[5.5rem] w-[3.7rem] shrink-0 rotate-6 overflow-hidden rounded-lg shadow-[0_10px_24px_-8px_rgb(0_0_0_/_0.8)] ring-2 ring-amber-200/80">
          <CardImage
            slug={card.slug}
            name={card.name}
            imagePath={card.imagePath}
            focusX={card.focusX}
            focusY={card.focusY}
          />
        </span>
      </div>
    </li>
  );
}
