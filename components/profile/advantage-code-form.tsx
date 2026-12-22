"use client";

import { useActionState, useId } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { usePlayerRefresh } from "@/components/layout/player-session";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { ADVANTAGE_CODE_MAX_LENGTH } from "@/lib/advantage/code";
import type { AdvantageRedeemError, AdvantageRedeemResult } from "@/lib/advantage/redeem";
import { redeemAdvantageCodeAction } from "@/server/actions/advantage-code";

const ERRORS: readonly AdvantageRedeemError[] = [
  "invalid",
  "unknown",
  "inactive",
  "exhausted",
  "already_redeemed",
  "rate_limited",
  "unauthenticated",
  "failed",
];

/**
 * Where the holder of a profile activates a Code avantage. The account is the session; the form
 * sends only the code.
 */
export function AdvantageCodeForm() {
  const t = useTranslations("Profile.advantage");
  const format = useFormatter();
  const { refreshBalance } = usePlayerRefresh();
  const [state, formAction, pending] = useActionState(
    async (previous: AdvantageRedeemResult | null, formData: FormData) => {
      const next = await redeemAdvantageCodeAction(previous, formData);
      // The balance in the header is read by the browser: a coin grant changed it.
      if (next.ok && "coins" in next.grant) await refreshBalance();
      return next;
    },
    null,
  );
  const inputId = useId();
  const error =
    state?.ok === false && ERRORS.includes(state.error) ? t(`error.${state.error}`) : null;

  return (
    <Surface className="p-6">
      <section aria-labelledby="advantage-title">
        <h2 id="advantage-title" className="text-lg font-bold text-foreground">
          {t("title")}
        </h2>
        <p className="mt-2 text-sm text-muted">{t("hint")}</p>
        <form action={formAction} className="mt-4 flex flex-col gap-3">
          <label
            htmlFor={inputId}
            className="flex flex-col gap-1.5 text-sm font-medium text-foreground"
          >
            {t("label")}
            <input
              id={inputId}
              name="code"
              maxLength={ADVANTAGE_CODE_MAX_LENGTH}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "advantage-error" : undefined}
              className="rounded-md border border-border bg-background px-3 py-2.5 uppercase text-foreground placeholder:text-muted focus:border-brand/60 focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </label>
          {state?.ok && (
            <p role="status" className="text-sm text-foreground">
              {"coins" in state.grant
                ? t("grantedCoins", { count: format.number(state.grant.coins) })
                : t("grantedCards", { count: format.number(state.grant.cards) })}
            </p>
          )}
          {error && (
            <p id="advantage-error" role="alert" className="text-sm text-red-300">
              {error}
            </p>
          )}
          <Button type="submit" disabled={pending} className="self-start">
            {pending ? t("pending") : t("submit")}
          </Button>
        </form>
      </section>
    </Surface>
  );
}
