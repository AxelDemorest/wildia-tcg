import Image from "next/image";
import { getCardArtPublicUrl } from "@/lib/cards/card-art-url";
import { DEFAULT_IMAGE_FOCUS, objectPositionFromFocus } from "@/lib/cards/image-focus";

type Props = {
  slug: string;
  name: string;
  imagePath: string | null;
  /** Focal point in percent; the photo is cropped around it. Defaults to the centre. */
  focusX?: number;
  focusY?: number;
  priority?: boolean;
};

/** Species art; fills its (positioned) parent edge to edge, the card face's preview window. */
export function CardImage({
  slug,
  name,
  imagePath,
  focusX = DEFAULT_IMAGE_FOCUS,
  focusY = DEFAULT_IMAGE_FOCUS,
  priority,
}: Props) {
  const url = getCardArtPublicUrl(imagePath);

  if (!url) {
    return (
      <div
        className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#0b2a1f] via-[#10241c] to-[#1b4a37] p-4 text-center"
        aria-hidden
      >
        <span className="text-xs font-semibold uppercase tracking-widest text-white/50">
          {slug}
        </span>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0f1a15]">
      <Image
        src={url}
        alt={name}
        fill
        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
        className="object-cover"
        style={{ objectPosition: objectPositionFromFocus(focusX, focusY) }}
        priority={priority}
        // Already WebP at most 1280 px (scripts/cards/lib/webp.ts). Serving the file as-is
        // keeps that encode and skips a Vercel transformation per card, width and format.
        unoptimized
      />
    </div>
  );
}
