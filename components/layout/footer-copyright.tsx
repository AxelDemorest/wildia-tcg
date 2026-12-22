"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

/**
 * The copyright line. The server passes its year (the build's, on a cached page), shown as is
 * until the browser corrects it with the year of the reader's clock.
 */
export function FooterCopyright({ serverYear }: { serverYear: number }) {
  const t = useTranslations("Layout");
  const [year, setYear] = useState(serverYear);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setYear(new Date().getFullYear());
  }, []);

  return <p className="text-center sm:text-left">{t("footerCopyright", { year })}</p>;
}
