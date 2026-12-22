import {
  CC_BY_SA_4_URL,
  cardShowsPixabayPhotoCredit,
  cardShowsWikimediaCredit,
} from "@/lib/cards/wikimedia-credit";
import type { PhotoCreditCard } from "@/lib/cards/wikimedia-credit";

type Labels = {
  photo: string;
  license: string;
  source: string;
  adaptedWebp: string;
  pixabay: string;
  pixabayLicense: string;
  pixabayHomeUrl: string;
  pixabayLicenseUrl: string;
};

type Props = {
  card: PhotoCreditCard;
  labels: Labels;
  className?: string;
};

const linkClass = "underline underline-offset-2";

/** Small photo credit under card art: Wikimedia Commons when set, otherwise Pixabay by default. */
export function CardPhotoCredit({ card, labels, className }: Props) {
  const classNames = className ?? "text-center text-[11px] leading-4 text-muted";

  if (cardShowsWikimediaCredit(card)) {
    return (
      <p className={classNames}>
        {labels.photo}{" "}
        <a
          href={card.image_source_url}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          {card.image_author}
        </a>{" "}
        ·{" "}
        <a href={CC_BY_SA_4_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {labels.license}
        </a>{" "}
        · {labels.source} · {labels.adaptedWebp}
      </p>
    );
  }

  if (!cardShowsPixabayPhotoCredit(card)) return null;

  return (
    <p className={classNames}>
      {labels.photo}{" "}
      <a
        href={labels.pixabayHomeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        {labels.pixabay}
      </a>{" "}
      ·{" "}
      <a
        href={labels.pixabayLicenseUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        {labels.pixabayLicense}
      </a>{" "}
      · {labels.adaptedWebp}
    </p>
  );
}