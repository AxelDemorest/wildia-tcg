"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { TradingCard } from "@/components/cards/trading-card";
import {
  CARD_REPORT_REASONS,
  cardReportInputSchema,
  type CardReportReason,
} from "@/lib/cards/card-report";
import type { CatalogCard } from "@/lib/cards/types";
import { submitCardReport, type CardReportActionState } from "@/server/actions/card-report";

type Props = {
  card: CatalogCard;
  locale: string;
  hasOpenReport: boolean;
  /** Called once a report is sent, so the caller can show it as open without a reload. */
  onReported: () => void;
};

const initial: CardReportActionState = null;

/** A little longer than the CSS exit, in case `transitionend` never fires. */
const CLOSE_FALLBACK_MS = 260;

/**
 * Report dialog on a catalogue card. The shell follows a two-pane settings panel
 * (context on the left, choices on the right, pill actions) in the site's own colours.
 */
export function CardReportDialog(props: Props) {
  const t = useTranslations("Catalog");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelCloseRef = useRef<(() => void) | null>(null);
  const titleId = "card-report-title";
  const [open, setOpen] = useState(false);
  /** Stays true through the exit transition, so the panel does not vanish on the first frame. */
  const [present, setPresent] = useState(false);
  const [openCount, setOpenCount] = useState(0);

  function cancelClose() {
    cancelCloseRef.current?.();
    cancelCloseRef.current = null;
  }

  function openDialog() {
    cancelClose();
    setOpenCount((count) => count + 1);
    setPresent(true);
    setOpen(true);
  }

  function releaseAfterClose() {
    cancelClose();
    const dialog = dialogRef.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!dialog || reduce) {
      setPresent(false);
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      dialog.removeEventListener("transitionend", onEnd);
      window.clearTimeout(timer);
      if (cancelCloseRef.current === cancel) cancelCloseRef.current = null;
      setPresent(false);
    };
    const onEnd = (event: TransitionEvent) => {
      if (event.target !== dialog || event.propertyName !== "opacity") return;
      finish();
    };
    const cancel = () => {
      settled = true;
      dialog.removeEventListener("transitionend", onEnd);
      window.clearTimeout(timer);
      if (cancelCloseRef.current === cancel) cancelCloseRef.current = null;
    };
    const timer = window.setTimeout(finish, CLOSE_FALLBACK_MS);
    dialog.addEventListener("transitionend", onEnd);
    cancelCloseRef.current = cancel;
  }

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    return () => {
      cancelCloseRef.current?.();
    };
  }, []);

  if (props.hasOpenReport && !open && !present) {
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled
          className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-medium text-white/40"
        >
          <FlagIcon />
          {t("report.open")}
        </button>
        <p className="text-sm text-muted">{t("report.alreadyOpen")}</p>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-border bg-white/[0.04] px-4 text-sm font-medium text-foreground transition hover:border-border-strong hover:bg-white/[0.07]"
      >
        <FlagIcon />
        {t("report.open")}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={() => {
          setOpen(false);
          releaseAfterClose();
        }}
        className="card-report-dialog m-auto w-[min(52rem,calc(100%-1.5rem))] max-w-[calc(100%-1.5rem)] rounded-3xl border border-white/10 bg-panel p-0 text-left text-foreground shadow-[0_32px_80px_-24px_rgb(0_0_0/0.65)]"
      >
        {present ? (
          <ReportForm key={openCount} {...props} titleId={titleId} close={() => setOpen(false)} />
        ) : null}
      </dialog>
    </>
  );
}

function ReportForm({
  card,
  locale,
  titleId,
  close,
  onReported,
}: Props & { titleId: string; close: () => void }) {
  const t = useTranslations("Catalog");
  const [state, action, pending] = useActionState(
    async (previous: CardReportActionState, formData: FormData) => {
      const result = await submitCardReport(previous, formData);
      if (result.ok) onReported();
      return result;
    },
    initial,
  );
  const [selected, setSelected] = useState<CardReportReason[]>([]);
  const [comment, setComment] = useState("");

  const parsed = cardReportInputSchema.safeParse({
    cardId: card.id,
    locale,
    reasons: selected,
    comment,
  });
  const canSubmit = parsed.success && !pending;
  const otherSelected = selected.includes("other");
  const commentTooLong =
    !parsed.success &&
    parsed.error.issues.some(
      (issue) => issue.path.includes("comment") && issue.message === "too_long",
    );

  function toggle(reason: CardReportReason) {
    setSelected((current) =>
      current.includes(reason) ? current.filter((item) => item !== reason) : [...current, reason],
    );
  }

  return (
    <div className="grid max-h-[calc(100dvh-1.5rem)] md:grid-cols-[18rem_1fr]">
      <aside className="flex flex-col items-center justify-center gap-4 border-b border-white/10 bg-surface px-4 py-5 md:border-r md:border-b-0 md:py-6">
        <div className="w-36 md:w-44">
          <TradingCard card={card} />
        </div>
        <p className="w-fit rounded-xl bg-white/[0.06] px-3 py-2 text-sm font-medium">
          {t("report.section")}
        </p>
      </aside>

      {state?.ok ? (
        <div className="flex min-h-[18rem] flex-col items-center justify-center px-6 py-10 text-center md:min-h-[32rem]">
          <h2 id={titleId} className="text-xl font-semibold tracking-tight">
            {t("report.thanksTitle")}
          </h2>
          <p className="mt-2 max-w-sm text-sm text-muted">{t("report.thanks")}</p>
          <button
            type="button"
            onClick={close}
            autoFocus
            className="mt-6 min-h-11 rounded-full bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-strong"
          >
            {t("report.close")}
          </button>
        </div>
      ) : (
        <div className="flex min-h-0 flex-col">
          <div className="border-b border-white/10 px-5 py-5 sm:px-6">
            <h2 id={titleId} className="text-xl font-semibold tracking-tight">
              {t("report.title")}
            </h2>
            <p className="mt-1 text-sm text-muted">{t("report.intro")}</p>
          </div>
          <form action={action} className="flex min-h-0 flex-1 flex-col">
            <input type="hidden" name="cardId" value={card.id} />
            <input type="hidden" name="locale" value={locale} />
            <fieldset className="min-h-0 overflow-y-auto">
              <legend className="sr-only">{t("report.reasonsLabel")}</legend>
              {CARD_REPORT_REASONS.map((reason) => {
                const on = selected.includes(reason);
                return (
                  <label
                    key={reason}
                    data-on={on ? "true" : undefined}
                    className="group flex min-h-12 cursor-pointer items-center justify-between gap-4 border-b border-white/10 px-5 py-3 sm:px-6"
                  >
                    <input
                      type="checkbox"
                      name="reasons"
                      value={reason}
                      checked={on}
                      onChange={() => toggle(reason)}
                      className="peer sr-only"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        {t(`report.reasons.${reason}`)}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {t(`report.reasonHint.${reason}`)}
                      </span>
                    </span>
                    <span
                      aria-hidden
                      className="relative h-7 w-12 shrink-0 rounded-full bg-white/15 transition peer-focus-visible:ring-2 peer-focus-visible:ring-secondary peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-panel group-data-[on]:bg-brand"
                    >
                      <span className="absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform group-data-[on]:translate-x-5" />
                    </span>
                  </label>
                );
              })}
            </fieldset>

            <div className="px-5 py-4 sm:px-6">
              <label
                htmlFor="card-report-comment"
                className="flex items-baseline justify-between gap-3"
              >
                <span className="text-sm font-medium">{t("report.commentLabel")}</span>
                <span className="text-xs text-muted">
                  {otherSelected ? t("report.commentRequired") : t("report.commentOptional")}
                </span>
              </label>
              <textarea
                id="card-report-comment"
                name="comment"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                rows={3}
                required={otherSelected}
                aria-invalid={commentTooLong || (state != null && !state.ok) || undefined}
                placeholder={t("report.commentPlaceholder")}
                className="mt-2 w-full resize-none rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground outline-none focus:border-brand focus:ring-2 focus:ring-brand/40"
              />
              {commentTooLong && !state && (
                <p className="mt-2 text-sm text-amber-200" role="alert">
                  {t("report.error.validation_error")}
                </p>
              )}
              {state && !state.ok && (
                <p className="mt-2 text-sm text-amber-200" role="alert">
                  {t(`report.error.${state.error}`)}
                </p>
              )}
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-end gap-2 border-t border-white/10 px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={close}
                className="min-h-11 rounded-full bg-white/10 px-5 text-sm font-medium text-foreground transition hover:bg-white/15"
              >
                {t("report.cancel")}
              </button>
              <button
                type="submit"
                disabled={!canSubmit}
                className="min-h-11 rounded-full bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/35"
              >
                {pending ? t("report.pending") : t("report.submit")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function FlagIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 21V4m0 0h9l-1.2 3.2L15 10.5H5" />
    </svg>
  );
}
