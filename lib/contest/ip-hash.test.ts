import { describe, expect, it } from "vitest";
import { contestIpHash } from "@/lib/contest/ip-hash";

describe("contestIpHash", () => {
  it("is stable for one address and different for another", () => {
    const first = contestIpHash("203.0.113.10");
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(contestIpHash("  203.0.113.10  ")).toBe(first);
    expect(contestIpHash("203.0.113.11")).not.toBe(first);
  });

  it("treats an IPv4-mapped IPv6 address as the IPv4", () => {
    expect(contestIpHash("::ffff:203.0.113.10")).toBe(contestIpHash("203.0.113.10"));
    expect(contestIpHash("::FFFF:203.0.113.10")).toBe(contestIpHash("203.0.113.10"));
  });

  it("returns null when the address cannot tell connections apart", () => {
    expect(contestIpHash("unknown")).toBeNull();
    expect(contestIpHash("  unknown  ")).toBeNull();
    expect(contestIpHash("")).toBeNull();
    expect(contestIpHash("   ")).toBeNull();
  });
});
