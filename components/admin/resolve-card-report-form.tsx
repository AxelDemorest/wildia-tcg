"use client";

import { useActionState } from "react";
import { resolveCardReport } from "@/server/actions/resolve-card-report";
import type { ResolveCardReportResult } from "@/lib/admin/card-reports";

export type ResolveCardReportLabels = {
  note: string;
  placeholder: string;
  submit: string;
  pending: string;
  error: Record<Extract<ResolveCardReportResult, { ok: false }>["error"], string>;
};

type Props = {
  reportId: string;
  labels: ResolveCardReportLabels;
};

/** Marks one open signalement traité. Labels come from the server: Admin strings stay there. */
export function ResolveCardReportForm({ reportId, labels }: Props) {
  const [state, action, pending] = useActionState(resolveCardReport, null);
  const error = state && !state.ok ? labels.error[state.error] : null;

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={reportId} />
      <label htmlFor="card-report-note" className="text-sm font-medium text-admin-ink">
        {labels.note}
      </label>
      <textarea
        id="card-report-note"
        name="note"
        rows={4}
        placeholder={labels.placeholder}
        className="w-full resize-y rounded-[8px] border border-admin-line bg-white px-3 py-2 text-admin-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
      />
      {error && (
        <p className="text-sm text-admin-moderator" role="alert">
          {error}
        </p>
      )}
      <div>
        <button
          type="submit"
          disabled={pending}
          className="h-10 cursor-pointer rounded-[8px] bg-brand px-4 font-semibold text-white disabled:cursor-default disabled:opacity-60"
        >
          {pending ? labels.pending : labels.submit}
        </button>
      </div>
    </form>
  );
}
