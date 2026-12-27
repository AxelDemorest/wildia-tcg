import { describe, expect, it, vi } from "vitest";
import {
  CARD_REPORTS_PAGE_SIZE,
  pathsRevalidatedAfterResolve,
  runListCardReports,
  runLoadCardReport,
  runResolveCardReport,
  type CardReportDetailRecord,
  type CardReportListRecord,
  type CardReportsPayload,
} from "@/lib/admin/card-reports";
import type { StaffSession } from "@/lib/auth/staff-session";

const viewer: StaffSession = {
  id: "user-1",
  email: "reader@example.test",
  role: "viewer",
};

const openReport: CardReportListRecord = {
  id: "11111111-1111-4111-8111-111111111111",
  created_at: "2026-12-17T10:00:00.000Z",
  card_slug: "lynx",
  card_name: "Lynx",
  player_name: "Ada",
  reasons: ["other", "image_framing", "image_framing", "nope"],
  comment: "Le cadrage coupe la tête",
  locale: "fr",
  status: "open",
};

function payload(reports: CardReportListRecord[], total = reports.length): CardReportsPayload {
  return { total, reports };
}

describe("runListCardReports", () => {
  it("returns a page and keeps only reasons the product knows", async () => {
    const fetchReports = vi.fn(async () => payload([openReport]));

    const result = await runListCardReports(viewer, 1, { fetchReports });

    expect(fetchReports).toHaveBeenCalledWith({ limit: CARD_REPORTS_PAGE_SIZE, offset: 0 });
    expect(result).toMatchObject({
      kind: "page",
      total: 1,
      page: 1,
      pageCount: 1,
      reports: [
        {
          id: openReport.id,
          cardName: "Lynx",
          reasons: ["other", "image_framing"],
          status: "open",
          locale: "fr",
        },
      ],
    });
  });

  it("leaves out a row whose status or locale cannot be shown", async () => {
    const fetchReports = vi.fn(async () =>
      payload([
        openReport,
        { ...openReport, id: "22222222-2222-4222-8222-222222222222", status: "archived" },
        { ...openReport, id: "33333333-3333-4333-8333-333333333333", locale: "de" },
      ]),
    );

    const result = await runListCardReports(viewer, 1, { fetchReports });

    expect(result.kind === "page" && result.reports.map((report) => report.id)).toEqual([
      openReport.id,
    ]);
  });

  it("sends a page past the end back to the last page", async () => {
    const fetchReports = vi.fn(async () => payload([], CARD_REPORTS_PAGE_SIZE + 1));

    const result = await runListCardReports(viewer, 3, { fetchReports });

    expect(result).toEqual({ kind: "redirect", page: 2 });
  });

  it("reports a failed read", async () => {
    const fetchReports = vi.fn(async () => {
      throw new Error("down");
    });

    const result = await runListCardReports(viewer, 1, { fetchReports });

    expect(result).toEqual({ kind: "failed" });
  });
});

describe("runLoadCardReport", () => {
  const detail: CardReportDetailRecord = { ...openReport, internal_note: "Illustration recadrée" };

  it("returns the report and its internal note", async () => {
    const fetchReport = vi.fn(async () => detail);

    const result = await runLoadCardReport(viewer, detail.id, { fetchReport });

    expect(result).toMatchObject({
      kind: "report",
      report: { id: detail.id, internalNote: "Illustration recadrée", status: "open" },
    });
  });

  it("does not read when the id is not a UUID", async () => {
    const fetchReport = vi.fn();

    const result = await runLoadCardReport(viewer, "nope", { fetchReport });

    expect(fetchReport).not.toHaveBeenCalled();
    expect(result).toEqual({ kind: "not_found" });
  });

  it("reports a missing row and a failed read apart", async () => {
    await expect(
      runLoadCardReport(viewer, detail.id, { fetchReport: async () => null }),
    ).resolves.toEqual({ kind: "not_found" });
    await expect(
      runLoadCardReport(viewer, detail.id, {
        fetchReport: async () => {
          throw new Error("down");
        },
      }),
    ).resolves.toEqual({ kind: "failed" });
  });
});

describe("runResolveCardReport", () => {
  const id = openReport.id;

  it("refuses a missing member before reading the note", async () => {
    const resolve = vi.fn();
    const refresh = vi.fn();

    const result = await runResolveCardReport(
      { id, note: "fait" },
      { getSession: async () => null, resolve, refresh },
    );

    expect(result).toEqual({ ok: false, error: "forbidden" });
    expect(resolve).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("refuses a note that is too long and does not write", async () => {
    const resolve = vi.fn();

    const result = await runResolveCardReport(
      { id, note: "é".repeat(2001) },
      { getSession: async () => viewer, resolve, refresh: vi.fn() },
    );

    expect(result).toEqual({ ok: false, error: "invalid" });
    expect(resolve).not.toHaveBeenCalled();
  });

  it("stores a blank note as null and refreshes after traité", async () => {
    const resolve = vi.fn(async () => "resolved" as const);
    const refresh = vi.fn();

    const result = await runResolveCardReport(
      { id, note: "   " },
      { getSession: async () => viewer, resolve, refresh },
    );

    expect(resolve).toHaveBeenCalledWith(id, null);
    expect(refresh).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: true });
  });

  it("maps a missing row, a closed row and a failed write", async () => {
    const refresh = vi.fn();
    await expect(
      runResolveCardReport(
        { id, note: "" },
        { getSession: async () => viewer, resolve: async () => "missing", refresh },
      ),
    ).resolves.toEqual({ ok: false, error: "not_found" });
    await expect(
      runResolveCardReport(
        { id, note: "" },
        { getSession: async () => viewer, resolve: async () => "closed", refresh },
      ),
    ).resolves.toEqual({ ok: false, error: "already_closed" });
    await expect(
      runResolveCardReport(
        { id, note: "" },
        {
          getSession: async () => viewer,
          resolve: async () => {
            throw new Error("down");
          },
          refresh,
        },
      ),
    ).resolves.toEqual({ ok: false, error: "failed" });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("pathsRevalidatedAfterResolve", () => {
  it("targets the report queue of each locale and no public card page", () => {
    expect([...pathsRevalidatedAfterResolve()].sort()).toEqual([
      "/en/admin/reports",
      "/fr/admin/reports",
    ]);
  });
});
