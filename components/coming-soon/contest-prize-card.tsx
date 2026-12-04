import Image from "next/image";
import { getTranslations } from "next-intl/server";
import sweetlipsArt from "@/assets/card/oriental-sweetlips-fish.webp";
import { CardFace } from "@/components/cards/trading-card";
import { Badge } from "@/components/ui/badge";

/** The one-of-one contest prize: not a catalog card, so its art ships with the app. */
export async function ContestPrizeCard() {
  const t = await getTranslations("ComingSoon");
  const name = t("contestCardName");
  return (
    <CardFace
      edition="sweetlips"
      shine="hover"
      name={name}
      art={
        <div className="absolute inset-0 overflow-hidden bg-[#0f1a15]">
          <Image
            src={sweetlipsArt}
            alt={name}
            fill
            sizes="11rem"
            placeholder="blur"
            className="object-cover"
            style={{ objectPosition: "58% 50%" }}
            priority
          />
        </div>
      }
      badge={<Badge>{t("contestCardEdition")}</Badge>}
    />
  );
}
