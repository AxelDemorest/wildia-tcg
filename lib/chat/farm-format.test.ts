import { describe, expect, it } from "vitest";
import { formatFarmPerHour } from "@/lib/chat/farm-format";

describe("formatFarmPerHour", () => {
  it("writes one decimal with a comma in French", () => {
    expect(formatFarmPerHour(35.4, "fr")).toBe("35,4");
  });

  it("writes one decimal with a point in English", () => {
    expect(formatFarmPerHour(35.4, "en")).toBe("35.4");
  });

  it("keeps a trailing zero so the figure always has one decimal", () => {
    expect(formatFarmPerHour(35, "en")).toBe("35.0");
  });

  it("rounds the farm of an unrounded rate to one decimal", () => {
    expect(formatFarmPerHour(0.009839 * 3600, "en")).toBe("35.4");
  });
});
