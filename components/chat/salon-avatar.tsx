"use client";

import Image from "next/image";
import { useState } from "react";
import { resolveProfileAvatarUrl } from "@/lib/profiles/avatar-url";
import { initials } from "@/lib/profiles/initials";

const AVATAR_GRADIENTS = [
  "from-emerald-400 to-teal-600",
  "from-sky-400 to-indigo-600",
  "from-amber-300 to-orange-600",
  "from-fuchsia-400 to-violet-600",
  "from-rose-400 to-red-600",
  "from-lime-300 to-emerald-600",
];

const AVATAR_CLASS =
  "grid shrink-0 place-items-center overflow-hidden rounded-full font-bold text-white shadow-[0_0_0_1px_rgb(79_214_156_/_0.35),0_4px_10px_-4px_rgb(0_0_0_/_0.8)]";

const AVATAR_SIZES = { md: "size-8 text-xs", sm: "size-5 text-[10px]" };

/** A gradient chosen from the author id, so the same player keeps the same colour. */
function gradientOf(authorId: string): string {
  const sum = Array.from(authorId).reduce((total, char) => total + char.charCodeAt(0), 0);
  return AVATAR_GRADIENTS[sum % AVATAR_GRADIENTS.length];
}

type Props = {
  authorId: string;
  name: string;
  avatarUrl: string | null;
  size?: keyof typeof AVATAR_SIZES;
};

/** The photo frozen with the message when it is usable and loads, else the initials on a gradient. */
export function SalonAvatar({ authorId, name, avatarUrl, size = "md" }: Props) {
  const className = `${AVATAR_CLASS} ${AVATAR_SIZES[size]}`;
  const [failed, setFailed] = useState(false);
  const src = resolveProfileAvatarUrl(avatarUrl);

  if (src && !failed) {
    return (
      <span aria-hidden className={className}>
        <Image
          src={src}
          alt=""
          width={32}
          height={32}
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span aria-hidden className={`${className} bg-gradient-to-br ${gradientOf(authorId)}`}>
      {initials(name)}
    </span>
  );
}
