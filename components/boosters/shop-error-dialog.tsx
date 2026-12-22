"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

type Props = {
  message: string | null;
  onDismiss: () => void;
};

/** A little longer than the CSS exit, in case `transitionend` never fires. */
const CLOSE_FALLBACK_MS = 260;

/** Shop refusal: a modal popup that opens and closes with the same motion as the report dialog. */
export function ShopErrorDialog({ message, onDismiss }: Props) {
  const t = useTranslations("Boosters");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelCloseRef = useRef<(() => void) | null>(null);
  const onDismissRef = useRef(onDismiss);
  const aliveRef = useRef(true);
  const [open, setOpen] = useState(false);
  const [present, setPresent] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  const [openedFor, setOpenedFor] = useState<string | null>(null);

  function cancelClose() {
    cancelCloseRef.current?.();
    cancelCloseRef.current = null;
  }

  function releaseAfterClose() {
    cancelClose();
    const dialog = dialogRef.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!dialog || reduce) {
      setPresent(false);
      setShown(null);
      onDismissRef.current();
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      dialog.removeEventListener("transitionend", onEnd);
      window.clearTimeout(timer);
      if (cancelCloseRef.current === cancel) cancelCloseRef.current = null;
      if (!aliveRef.current) return;
      setPresent(false);
      setShown(null);
      onDismissRef.current();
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

  // Keep the latest dismiss callback for the close animation, without writing the ref during render.
  useLayoutEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  // Open when the shop reports a refusal. Compare against the last opened message, not `shown`:
  // `shown` is cleared at the end of the close animation, while the parent still holds the text.
  if (message && message !== openedFor) {
    setOpenedFor(message);
    setShown(message);
    setPresent(true);
    setOpen(true);
  }
  if (!message && openedFor) {
    setOpenedFor(null);
  }

  useLayoutEffect(() => {
    if (openedFor) cancelClose();
  }, [openedFor]);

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
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      cancelCloseRef.current?.();
    };
  }, []);

  function close() {
    setOpen(false);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="shop-error-title"
      onClose={() => {
        setOpen(false);
        releaseAfterClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) close();
      }}
      className="shop-error-dialog m-auto w-[min(24rem,calc(100%-1.5rem))] max-w-[calc(100%-1.5rem)] rounded-xl border border-white/10 bg-panel p-5 text-left text-foreground shadow-[0_24px_48px_-20px_rgb(0_0_0/0.8)]"
    >
      {present && shown ? (
        <div className="flex flex-col gap-4">
          <h2 id="shop-error-title" className="text-base font-bold text-foreground">
            {t("errorTitle")}
          </h2>
          <p className="text-sm leading-relaxed text-red-300" role="alert">
            {shown}
          </p>
          <button
            type="button"
            onClick={close}
            className="ml-auto inline-flex min-h-10 items-center rounded-md bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-strong"
          >
            {t("errorClose")}
          </button>
        </div>
      ) : null}
    </dialog>
  );
}
