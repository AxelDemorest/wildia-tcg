"use client";

import { startTransition, useActionState, useId } from "react";
import { AdminDialog } from "@/components/admin/admin-dialog";
import { SettingError } from "@/components/admin/setting-error";
import type { ComingSoonSaveResult } from "@/lib/admin/coming-soon-setting";
import { saveComingSoon } from "@/server/actions/admin-settings";

/** The texts of one direction: closing the site (turning the mode on) or opening it. */
type SwitchLabels = { button: string; title: string; text: string; confirm: string };

type Labels = {
  title: string;
  label: string;
  /** Under the status, also the button's accessible description. */
  help: string;
  on: string;
  off: string;
  /** Shown while the mode is off: turns it on. */
  close: SwitchLabels;
  /** Shown while the mode is on: turns it off. */
  open: SwitchLabels;
  cancel: string;
  /** Any failure of the save, shown in the dialog. */
  failed: string;
};

type Props = {
  /** Whether coming-soon mode is on, read by the server. */
  comingSoon: boolean;
  labels: Labels;
};

type ConfirmationProps = { next: boolean; labels: Labels; confirm: string; close: () => void };

/**
 * The dialog's message and buttons. The browser sends the mode wanted only; a failure keeps the
 * dialog open with its message.
 */
function ComingSoonConfirmation({ next, labels, confirm, close }: ConfirmationProps) {
  const [result, formAction, pending] = useActionState(
    async (previous: ComingSoonSaveResult | null, formData: FormData) => {
      const saved = await saveComingSoon(previous, formData);
      // In the action's transition: the dialog closes as the refreshed page appears.
      if (saved.ok) startTransition(close);
      return saved;
    },
    null,
  );

  return (
    <>
      {result?.ok === false && <SettingError>{labels.failed}</SettingError>}
      <form action={formAction} className="mt-2 flex justify-end gap-2">
        <input type="hidden" name="comingSoon" value={String(next)} />
        <button
          type="button"
          onClick={close}
          className="h-10 cursor-pointer rounded-[8px] border border-admin-line-strong bg-white px-4 font-medium text-admin-ink"
        >
          {labels.cancel}
        </button>
        <button
          type="submit"
          disabled={pending}
          className="h-10 cursor-pointer rounded-[8px] bg-brand px-4 font-semibold text-white disabled:cursor-default"
        >
          {confirm}
        </button>
      </form>
    </>
  );
}

/**
 * The Site card of the Paramètres page: whether coming-soon mode is on, and the button that turns
 * it the other way after a confirmation dialog, which opens with the focus on Annuler.
 */
export function ComingSoonCard({ comingSoon, labels }: Props) {
  const labelId = useId();
  const helpId = useId();
  const direction = comingSoon ? labels.open : labels.close;

  return (
    <section className="flex flex-[1_1_360px] flex-col gap-4 rounded-xl border border-admin-line bg-white p-6">
      <h2 className="text-lg/6 font-semibold text-admin-ink">{labels.title}</h2>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-3">
          <span id={labelId} className="font-semibold text-admin-ink">
            {labels.label}
          </span>
          {/* A live region: the new status is announced once the page shows the change. */}
          <span
            role="status"
            aria-labelledby={labelId}
            className={`inline-flex h-[22px] items-center rounded-[6px] px-2 text-[12px] font-semibold ${
              comingSoon
                ? "bg-admin-brand-soft text-brand-strong"
                : "bg-admin-subtle text-admin-text"
            }`}
          >
            {comingSoon ? labels.on : labels.off}
          </span>
        </div>
        <p id={helpId} className="text-[13px]/[18px] text-admin-muted">
          {labels.help}
        </p>
      </div>
      <div className="mt-auto flex justify-end">
        <AdminDialog
          trigger={(open) => (
            <button
              type="button"
              aria-describedby={helpId}
              onClick={open}
              className="h-10 cursor-pointer rounded-[8px] bg-brand px-4 font-semibold text-white"
            >
              {direction.button}
            </button>
          )}
          title={direction.title}
          text={direction.text}
        >
          {(close) => (
            <ComingSoonConfirmation
              next={!comingSoon}
              labels={labels}
              confirm={direction.confirm}
              close={close}
            />
          )}
        </AdminDialog>
      </div>
    </section>
  );
}
