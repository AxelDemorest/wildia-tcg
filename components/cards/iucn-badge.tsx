"use client";

import { useTranslations } from "next-intl";
import { iucnStarClass } from "@/lib/cards/iucn";
import type { IucnStatus } from "@/lib/cards/types";

type Props = {
  status: IucnStatus;
};

function StatusStar({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden>
      <path
        fill="currentColor"
        d="M8 0.6 9.15 6.1 14.7 7.25 9.15 8.4 8 13.9 6.85 8.4 1.3 7.25 6.85 6.1Z"
      />
    </svg>
  );
}

/** Dark pill with the IUCN category name and a matching status-coloured star. */
export function IucnBadge({ status }: Props) {
  const t = useTranslations("Catalog.iucn");
  const label = t(status);
  const tone = iucnStarClass(status);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#161817] px-2 py-0.5 text-xs font-medium shadow-[0_1px_2px_rgb(0_0_0/0.35)]"
      title={`${t("title")} : ${label}`}
    >
      <span className={tone}>{label}</span>
      <StatusStar className={`size-2.5 shrink-0 ${tone}`} />
    </span>
  );
}
