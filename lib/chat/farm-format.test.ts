import { describe, expect, it } from "vitest";
import { formatFarmPerHour } from "@/lib/chat/farm-format";

describe("formatFarmPerHour", () => {
  it("writes one decimal with a comma in French", () => {
    expect(formatFarmPerHour(35.4, 1, "fr")).toBe("35,4");
  });

  it("writes one decimal with a point in English", () => {
    expect(formatFarmPerHour(35.4, 1, "en")).toBe("35.4");
  });

  it("multiplies the farm of one card by the quantity before rounding", () => {
    expect(formatFarmPerHour(35.4, 2, "fr")).toBe("70,8");
  });

  it("keeps a trailing zero so the figure always has one decimal", () => {
    expect(formatFarmPerHour(35, 1, "en")).toBe("35.0");
  });

  it("rounds the farm of an unrounded rate to one decimal", () => {
    expect(formatFarmPerHour(0.009839 * 3600, 1, "en")).toBe("35.4");
  });
});
