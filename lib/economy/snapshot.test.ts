import { describe, expect, it } from "vitest";
import { parseSnapshot } from "./snapshot";

describe("parseSnapshot", () => {
  it.each([null, "text"])(
    "throws on a response that is not an object (%s)",
    (data) => {
      expect(() => parseSnapshot(data)).toThrow("Invalid sync response");
    },
  );

  it("reads balance, accrued and delta_seconds as numbers", () => {
    expect(parseSnapshot({ balance: "120", accrued: 3, delta_seconds: "45" })).toEqual({
      balance: 120,
      accrued: 3,
      deltaSeconds: 45,
    });
  });

  it("gives 0 for the missing fields", () => {
    expect(parseSnapshot({})).toEqual({ balance: 0, accrued: 0, deltaSeconds: 0 });
  });
});
