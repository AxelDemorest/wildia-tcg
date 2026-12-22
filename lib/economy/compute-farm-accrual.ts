/** After this many seconds away, cards stop farming until the next visit. */
export const FARM_OFFLINE_CAP_SECONDS = 3 * 3600;

/**
 * Pure farm accrual for tests and docs.
 * Must match SQL: floor(ratePerSecond * min(deltaSeconds, 3 h) * multiplier * palierFactor)
 */
export function computeFarmAccrual(
  ratePerSecond: number,
  deltaSeconds: number,
  multiplier = 1,
  palierFactor = 1,
): number {
  if (deltaSeconds <= 0 || ratePerSecond <= 0) return 0;
  const farmSeconds = Math.min(deltaSeconds, FARM_OFFLINE_CAP_SECONDS);
  return Math.floor(ratePerSecond * farmSeconds * multiplier * palierFactor);
}

/** Each owned species farms once: extra copies of the same card do not add to the rate. */
export function aggregateFarmRate(entries: { farmRateBase: number; quantity: number }[]): number {
  return entries.reduce((sum, e) => sum + (e.quantity > 0 ? e.farmRateBase : 0), 0);
}
