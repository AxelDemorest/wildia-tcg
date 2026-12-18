"use client";

import { useActionState } from "react";
import { SettingError } from "@/components/admin/setting-error";
import type { DrawContestResult } from "@/lib/admin/draw-contest";
import { drawContestWinnerAction } from "@/server/actions/draw-contest";

type StoredWinner = { email: string; mailSent: boolean; advantageCode: string | null };

type Labels = {
  title: string;
  help: string;
  draw: string;
  drawing: string;
  mailSent: string;
  mailHeld: string;
  mailPending: string;
  mailFailed: string;
  mailUnconfigured: string;
  empty: string;
  failed: string;
  loadFailed: string;
  code: string;
  choose: string;
  choosePlaceholder: string;
  noCode: string;
  codeRequired: string;
  unknownCode: string;
};

type Choice = { code: string; usageLabel: string };

type Props = {
  winner: StoredWinner | null;
  /** False when the list of entries could not be read. */
  loadFailed: boolean;
  /** True when at least one inscrit can be drawn. */
  canDraw: boolean;
  /** True on the production deployment, where the mail is sent. */
  sendsMail: boolean;
  codes: Choice[];
  labels: Labels;
};

function shownWinner(
  result: DrawContestResult | null,
  stored: StoredWinner | null,
): StoredWinner | null {
  if (result?.ok) {
    return {
      email: result.winner.email,
      mailSent: result.mail === "sent",
      advantageCode: result.winner.advantageCode,
    };
  }
  if (
    result &&
    !result.ok &&
    (result.error === "mail_failed" || result.error === "mail_unconfigured")
  ) {
    return {
      email: result.winner.email,
      mailSent: false,
      advantageCode: result.winner.advantageCode,
    };
  }
  return stored;
}

/** Draws one inscrit, or shows the one already drawn. The mail leaves only in production. */
export function ContestDraw({ winner, loadFailed, canDraw, sendsMail, codes, labels }: Props) {
  const [result, formAction, pending] = useActionState(drawContestWinnerAction, null);
  const shown = shownWinner(result, winner);
  const mailSent = shown?.mailSent ?? false;

  let note: string | null = null;
  let alert: string | null = null;
  if (loadFailed && !result) {
    alert = labels.loadFailed;
  } else if (!result) {
    if (shown?.mailSent) note = labels.mailSent;
    else if (shown) note = sendsMail ? labels.mailPending : labels.mailHeld;
  } else if (result.ok) {
    note = result.mail === "sent" ? labels.mailSent : labels.mailHeld;
  } else if (result.error === "mail_failed") {
    alert = labels.mailFailed;
  } else if (result.error === "mail_unconfigured") {
    alert = labels.mailUnconfigured;
  } else if (result.error === "empty") {
    alert = labels.empty;
  } else if (result.error === "code_required") {
    alert = labels.codeRequired;
  } else if (result.error === "unknown_code") {
    alert = labels.unknownCode;
  } else {
    alert = labels.failed;
  }

  const needsChoice = !shown?.advantageCode;
  const disabled = pending || mailSent || (!shown && !canDraw) || (needsChoice && codes.length === 0);

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-admin-line bg-white p-6">
      <h2 className="text-lg font-semibold text-admin-ink">{labels.title}</h2>
      <p className="text-sm text-admin-muted">{labels.help}</p>
      {shown && (
        <p className="text-admin-ink">
          <span className="font-semibold">{shown.email}</span>
          {shown.advantageCode && (
            <>
              <span className="mt-1 block text-sm text-admin-muted">{labels.code}</span>
              <span className="font-semibold tracking-wide">{shown.advantageCode}</span>
            </>
          )}
        </p>
      )}
      {note && (
        <p role="status" className="text-sm text-admin-muted">
          {note}
        </p>
      )}
      {alert && <SettingError>{alert}</SettingError>}
      {!mailSent && (
        <form action={formAction} className="flex flex-col items-start gap-3">
          {needsChoice &&
            (codes.length === 0 ? (
              <p className="text-sm text-admin-muted">{labels.noCode}</p>
            ) : (
              <label className="flex w-full max-w-sm flex-col gap-1 text-sm font-semibold text-admin-ink">
                {labels.choose}
                <select
                  name="code"
                  required
                  disabled={pending}
                  defaultValue=""
                  className="h-10 rounded-[8px] border border-admin-line-strong bg-white px-3 font-normal text-admin-ink"
                >
                  <option value="">{labels.choosePlaceholder}</option>
                  {codes.map((choice) => (
                    <option key={choice.code} value={choice.code}>
                      {choice.code} · {choice.usageLabel}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          <button
            type="submit"
            disabled={disabled}
            className="h-10 cursor-pointer rounded-[8px] bg-brand px-4 font-semibold text-white disabled:cursor-default disabled:opacity-60"
          >
            {pending ? labels.drawing : labels.draw}
          </button>
        </form>
      )}
    </section>
  );
}
