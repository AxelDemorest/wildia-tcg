import { describe, expect, it } from "vitest";
import { tutorialIsPending } from "./progress";

describe("tutorialIsPending", () => {
  it("is pending only when a row exists and the tutorial is not completed", () => {
    expect(tutorialIsPending({ completed_at: null })).toBe(true);
  });

  it("is not pending for a completed row, or when the compte has no row", () => {
    expect(tutorialIsPending({ completed_at: "2026-12-19T12:00:00.000Z" })).toBe(false);
    expect(tutorialIsPending(null)).toBe(false);
  });
});
