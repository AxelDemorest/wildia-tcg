"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import type { ReferralSummary } from "@/lib/referrals/summary";

type Props = {
  code: string;
  /** `null` when the summary could not be read: the counters and the status are left out. */
  summary: ReferralSummary | null;
};

type CopyState = "idle" | "copied" | "failed";

/**
 * The holder's Code de parrainage, its advantage for a Filleul and a one-click copy; then their
 * counters as a Parrain and, for a Filleul, the state of their own Parrainage.
 */
export function ReferralSection({ code, summary }: Props) {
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
        {summary?.refereeStatus && (
          <p className="mt-6 text-sm text-foreground">
            {summary.refereeStatus === "settled"
              ? t("refereeStatusSettled")
              : t("refereeStatusPending")}
          </p>
        )}
        {summary && (
          <dl className="mt-6 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
            <div className="bg-surface p-4">
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                {t("referrerPendingLabel")}
              </dt>
              <dd className="mt-1 text-3xl font-extrabold tabular-nums text-foreground">
                {summary.pending}
              </dd>
            </div>
            <div className="bg-surface p-4">
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
                {t("referrerRewardedLabel")}
              </dt>
              <dd className="mt-1 text-3xl font-extrabold tabular-nums text-foreground">
                {summary.rewarded}
              </dd>
            </div>
          </dl>
        )}
      </section>
    </Surface>
  );
}
