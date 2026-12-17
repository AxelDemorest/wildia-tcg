import { describe, expect, it, vi } from "vitest";
import type { CardReportInput } from "@/lib/cards/card-report";
import { runSubmitCardReport, type SubmitCardReportDeps } from "@/lib/cards/submit-card-report";

const cardId = "22222222-2222-4222-8222-222222222222";

const valid = {
  cardId,
  locale: "fr",
  reasons: ["image_framing"],
  comment: "  Le museau est coupé  ",
};

function deps(overrides: Partial<SubmitCardReportDeps> = {}): SubmitCardReportDeps {
  return {
    getUserId: vi.fn(async () => "user-1"),
    checkRateLimit: vi.fn(async () => true),
    cardExists: vi.fn(async () => true),
    hasOpenReport: vi.fn(async () => false),
    insertReport: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe("runSubmitCardReport", () => {
  it("stores the normalized report for the signed-in player", async () => {
    const collaborators = deps();

    const result = await runSubmitCardReport(valid, collaborators);

    expect(result).toEqual({ ok: true });
    expect(collaborators.insertReport).toHaveBeenCalledWith("user-1", {
      cardId,
      locale: "fr",
      reasons: ["image_framing"],
      comment: "Le museau est coupé",
    } satisfies CardReportInput);
    expect(collaborators.checkRateLimit).toHaveBeenCalledWith("user-1");
  });

  it("answers validation_error without reading the session when the input is refused", async () => {
    const collaborators = deps();

    const result = await runSubmitCardReport({ ...valid, reasons: [] }, collaborators);

    expect(result).toEqual({ ok: false, error: "validation_error" });
    expect(collaborators.getUserId).not.toHaveBeenCalled();
    expect(collaborators.insertReport).not.toHaveBeenCalled();
  });

  it("answers unauthorized, without a rate limit check, when nobody is signed in", async () => {
    const collaborators = deps({ getUserId: vi.fn(async () => null) });

    const result = await runSubmitCardReport(valid, collaborators);

    expect(result).toEqual({ ok: false, error: "unauthorized" });
    expect(collaborators.checkRateLimit).not.toHaveBeenCalled();
    expect(collaborators.insertReport).not.toHaveBeenCalled();
  });

  it("answers not_found, without counting a creation, when the card is gone", async () => {
    const collaborators = deps({ cardExists: vi.fn(async () => false) });

    const result = await runSubmitCardReport(valid, collaborators);

    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(collaborators.checkRateLimit).not.toHaveBeenCalled();
    expect(collaborators.insertReport).not.toHaveBeenCalled();
  });

  it("answers already_open, without a new row, when this player already has an open report", async () => {
    const collaborators = deps({ hasOpenReport: vi.fn(async () => true) });

    const result = await runSubmitCardReport(valid, collaborators);

    expect(result).toEqual({ ok: false, error: "already_open" });
    expect(collaborators.hasOpenReport).toHaveBeenCalledWith("user-1", cardId);
    expect(collaborators.checkRateLimit).not.toHaveBeenCalled();
    expect(collaborators.insertReport).not.toHaveBeenCalled();
  });

  it("answers rate_limited, without inserting, once this player is over the creation cap", async () => {
    const collaborators = deps({ checkRateLimit: vi.fn(async () => false) });

    const result = await runSubmitCardReport(valid, collaborators);

    expect(result).toEqual({ ok: false, error: "rate_limited" });
    expect(collaborators.insertReport).not.toHaveBeenCalled();
  });

  it("turns a lost race on the open report into already_open", async () => {
    const collaborators = deps({
      insertReport: vi.fn(async () => {
        throw new Error("already_open");
      }),
    });

    const result = await runSubmitCardReport(valid, collaborators);

    expect(result).toEqual({ ok: false, error: "already_open" });
  });

  it("turns a card that disappeared before insert into not_found", async () => {
    const collaborators = deps({
      insertReport: vi.fn(async () => {
        throw new Error("not_found");
      }),
    });

    expect(await runSubmitCardReport(valid, collaborators)).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  it("answers failed when the insert throws something else", async () => {
    const collaborators = deps({
      insertReport: vi.fn(async () => {
        throw new Error("connection reset");
      }),
    });

    expect(await runSubmitCardReport(valid, collaborators)).toEqual({ ok: false, error: "failed" });
  });
});
