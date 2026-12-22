/**
 * Runs a browser read that may fail: its value when it resolves, `fallback` when it rejects or
 * throws, after logging the error once.
 */
export async function orWhenUnreadable<T>(
  read: () => Promise<T>,
  fallback: T,
  logError: (error: unknown) => void,
): Promise<T> {
  try {
    return await read();
  } catch (error) {
    logError(error);
    return fallback;
  }
}
