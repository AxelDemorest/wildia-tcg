import { createHash } from "node:crypto";

/**
 * Fixed prefix so the stored value is not a raw hash of the address. It lives in the source:
 * it stops a casual lookup of the column, and the column itself is never sent to a browser.
 */
const CONTEST_IP_PREFIX = "wildia-contest-ip-v1";

/**
 * Hex sha256 of the client address, or null when there is nothing to tell connections apart
 * (`unknown`, blank). IPv6 mapped over IPv4 (`::ffff:203.0.113.10`) is the same as the IPv4.
 */
export function contestIpHash(ip: string): string | null {
  let value = ip.trim().toLowerCase();
  if (value.startsWith("::ffff:")) {
    const mapped = value.slice("::ffff:".length);
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(mapped)) value = mapped;
  }
  if (value === "" || value === "unknown") return null;

  return createHash("sha256").update(`${CONTEST_IP_PREFIX}\0${value}`).digest("hex");
}
