export type CachedFlagOptions = {
  /** Reads the flag from its store; throws when the read fails. */
  read: () => Promise<boolean>;
  /** How long a read is kept before the next call reads again. */
  ttlMs: number;
  /** Returned while no read has succeeded yet. */
  fallback: boolean;
  /** Receives a failed read; the last value read (or `fallback`) is returned in its place. */
  logError: (error: unknown) => void;
  now?: () => number;
};

/**
 * A flag read at most once per `ttlMs`, for code that runs on every request (the proxy, where
 * `use cache` has no effect). Calls arriving during a read share it. A failed read keeps the last
 * value read, or `fallback` before any, and is tried again after `ttlMs` too.
 */
export function cachedFlag({
  read,
  ttlMs,
  fallback,
  logError,
  now = Date.now,
}: CachedFlagOptions): () => Promise<boolean> {
  let value: boolean | null = null;
  let readAt = Number.NEGATIVE_INFINITY;
  let pending: Promise<boolean> | null = null;

  return () => {
    if (now() - readAt < ttlMs) return Promise.resolve(value ?? fallback);

    pending ??= read()
      .then((fresh) => {
        value = fresh;
        return fresh;
      })
      .catch((error: unknown) => {
        logError(error);
        return value ?? fallback;
      })
      .finally(() => {
        readAt = now();
        pending = null;
      });
    return pending;
  };
}
