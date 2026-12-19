"use client";

import Image from "next/image";
import { useState } from "react";
import { ProfileIcon } from "@/components/ui/icons";

type Props = {
  src: string | null;
  sizes: string;
  iconClassName?: string;
  priority?: boolean;
};

/** Profile photo when a usable URL is set and loads; otherwise a user icon. */
export function ProfileAvatar({
  src,
  sizes,
  iconClassName = "size-5 text-muted",
  priority,
}: Props) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <ProfileIcon className={iconClassName} />;
  }

  return (
    <Image
      src={src}
      alt=""
      fill
      sizes={sizes}
      className="object-cover"
      priority={priority}
      onError={() => setFailed(true)}
    />
  );
}
