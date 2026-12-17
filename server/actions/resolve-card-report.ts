"use server";

import { refresh, revalidatePath } from "next/cache";
import { routing } from "@/i18n/routing";
import { runResolveCardReport, type ResolveCardReportResult } from "@/lib/admin/card-reports";
import { resolveOpenCardReport } from "@/server/admin/card-reports";
import { getStaffSession } from "@/server/auth/require-staff";

/** The staff session, read again: anyone can POST an action. */
const getSession = () => getStaffSession(routing.defaultLocale);

function refreshReports() {
  for (const locale of routing.locales) {
    revalidatePath(`/${locale}/admin/reports`, "layout");
    revalidatePath(`/${locale}/cards`, "layout");
  }
  refresh();
}

/** Marks the signalement of this form traité. A blank note is stored as null. */
export async function resolveCardReport(
  _prev: ResolveCardReportResult | null,
  formData: FormData,
): Promise<ResolveCardReportResult> {
  return runResolveCardReport(
    { id: formData.get("id"), note: formData.get("note") ?? "" },
    { getSession, resolve: resolveOpenCardReport, refresh: refreshReports },
  );
}
