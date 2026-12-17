import { describe, expect, it } from "vitest";
import { decimalIn, wholeNumberIn } from "@/lib/admin/whole-number";

const bounds = { min: 0, max: 1000 };

describe("wholeNumberIn", () => {
  it("reads a string of digits within the bounds as a number", () => {
    expect(wholeNumberIn("30", bounds)).toBe(30);
  });

  it.each(["1.5", "5.0", "1e3", "", "abc", "-5"])("refuses the text %j", (raw) => {
    expect(wholeNumberIn(raw, bounds)).toBeNull();
  });

  it.each([5, null, undefined])("refuses %j, which is not a string", (raw) => {
    expect(wholeNumberIn(raw, bounds)).toBeNull();
  });
});

describe("decimalIn", () => {
  const bounds = { min: 0, max: 1000 };

  it.each([
    ["0.3", 0.3],
    ["0,3", 0.3],
    ["10", 10],
    ["0", 0],
    ["1000", 1000],
    ["0.1234", 0.1234],
  ])("reads %j as %s", (raw, value) => {
    expect(decimalIn(raw, bounds)).toBe(value);
  });

  it.each(["1000.1", "1001", "-1", "1e2", "", "abc", "1.23456"])("refuses %j", (raw) => {
    expect(decimalIn(raw, bounds)).toBeNull();
  });
});
