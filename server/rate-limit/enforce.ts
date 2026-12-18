import "server-only";

import { checkRateLimit } from "@/lib/rate-limit/check";
import { getClientIpForRateLimit } from "@/server/rate-limit/request-key";

const AUTH_LIMIT = 20;
const AUTH_WINDOW_MS = 60_000;
const SIGNUP_ADDRESS_LIMIT = 1;
const SIGNUP_ADDRESS_WINDOW_MS = 60_000;
const CONTEST_LIMIT = 5;
const CONTEST_WINDOW_MS = 60_000;
const OPEN_BOOSTER_LIMIT = 12;
const OPEN_BOOSTER_WINDOW_MS = 60_000;
const CARD_REPORT_LIMIT = 20;
const CARD_REPORT_WINDOW_MS = 24 * 60 * 60 * 1000;
const ADVANTAGE_REDEEM_LIMIT = 20;
const ADVANTAGE_REDEEM_WINDOW_MS = 60_000;

export async function assertAuthRateLimit(): Promise<boolean> {
  const ip = await getClientIpForRateLimit();
  return checkRateLimit(`auth:${ip}`, AUTH_LIMIT, AUTH_WINDOW_MS).allowed;
}

/** One e-mail sign-up per address and minute; `address` is normalized (trimmed, lower case). */
export async function assertSignUpAddressRateLimit(address: string): Promise<boolean> {
  return checkRateLimit(`signup:${address}`, SIGNUP_ADDRESS_LIMIT, SIGNUP_ADDRESS_WINDOW_MS)
    .allowed;
}

export async function assertContestRateLimit(): Promise<boolean> {
  const ip = await getClientIpForRateLimit();
  return checkRateLimit(`contest:${ip}`, CONTEST_LIMIT, CONTEST_WINDOW_MS).allowed;
}

export async function assertOpenBoosterRateLimit(userId: string): Promise<boolean> {
  return checkRateLimit(`open_booster:${userId}`, OPEN_BOOSTER_LIMIT, OPEN_BOOSTER_WINDOW_MS)
    .allowed;
}

/** Twenty Code avantage activations per player and per minute, refusals included. */
export async function assertAdvantageRedeemRateLimit(userId: string): Promise<boolean> {
  return checkRateLimit(
    `advantage_code:${userId}`,
    ADVANTAGE_REDEEM_LIMIT,
    ADVANTAGE_REDEEM_WINDOW_MS,
  ).allowed;
}

/** Twenty card-report creations per player and per 24 hours. Refusals are not counted. */
export async function assertCardReportRateLimit(userId: string): Promise<boolean> {
  return checkRateLimit(`card_report:${userId}`, CARD_REPORT_LIMIT, CARD_REPORT_WINDOW_MS).allowed;
}
