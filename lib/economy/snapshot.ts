export type EconomySnapshot = {
  balance: number;
  accrued: number;
  deltaSeconds: number;
};

/** Reads the answer of the `sync_user_economy` function. */
export function parseSnapshot(data: unknown): EconomySnapshot {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid sync response");
  }
  const row = data as Record<string, unknown>;
  return {
    balance: Number(row.balance ?? 0),
    accrued: Number(row.accrued ?? 0),
    deltaSeconds: Number(row.delta_seconds ?? 0),
  };
}
