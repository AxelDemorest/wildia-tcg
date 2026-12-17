"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";

type Props = { code: string };

type CopyState = "idle" | "copied" | "failed";

/** The holder's Code de parrainage, its advantage for a Filleul and a one-click copy. */
export function ReferralSection({ code }: Props) {
  const t = useTranslations("Referral");
  const [copy, setCopy] = useState<CopyState>("idle");

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  }

  return (
    <Surface className="p-6">
      <section aria-labelledby="referral-title">
        <h2 id="referral-title" className="text-lg font-bold text-foreground">
          {t("title")}
        </h2>
        <p className="mt-4 font-mono text-3xl font-extrabold tracking-widest text-foreground">
          {code}
        </p>
        <p className="mt-3 text-sm text-muted">{t("advantage")}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button onClick={copyCode}>{t("copy")}</Button>
          <p role="status" className="text-sm text-muted">
            {copy === "copied" ? t("copied") : null}
          </p>
        </div>
        {copy === "failed" && (
          <p className="mt-3 text-sm text-red-300" role="alert">
            {t("copyFailed")}
          </p>
        )}
      </section>
    </Surface>
  );
}
