import { describe, expect, it, vi } from "vitest";
import { cachedFlag } from "@/lib/coming-soon/cached-flag";

/** A clock the test moves by hand, and a store whose answers the test queues. */
function setup(fallback = true) {
  let time = 0;
  const answers: (boolean | Error)[] = [];
  const read = vi.fn(async () => {
    const answer = answers.shift();
    if (answer === undefined) throw new Error("no answer queued");
    if (answer instanceof Error) throw answer;
    return answer;
  });
  const logError = vi.fn();
  const flag = cachedFlag({ read, ttlMs: 10_000, fallback, logError, now: () => time });
  return {
    flag,
    read,
    logError,
    answer: (...values: (boolean | Error)[]) => answers.push(...values),
    advance: (ms: number) => {
      time += ms;
    },
  };
}

describe("cachedFlag", () => {
  it("reads the store on the first call", async () => {
    const s = setup();
    s.answer(false);

    expect(await s.flag()).toBe(false);
    expect(s.read).toHaveBeenCalledOnce();
  });

  it("keeps a value for the TTL, then reads again", async () => {
    const s = setup();
    s.answer(false, true);

    await s.flag();
    s.advance(9_999);
    expect(await s.flag()).toBe(false);
    expect(s.read).toHaveBeenCalledOnce();

    s.advance(1);
    expect(await s.flag()).toBe(true);
    expect(s.read).toHaveBeenCalledTimes(2);
  });

  it("shares one read between calls that arrive while it runs", async () => {
    const s = setup();
    s.answer(false);

    const values = await Promise.all([s.flag(), s.flag(), s.flag()]);

    expect(values).toEqual([false, false, false]);
    expect(s.read).toHaveBeenCalledOnce();
  });

  it("keeps the last value read when a read fails, and logs the failure", async () => {
    const s = setup(true);
    const failure = new Error("database down");
    s.answer(false, failure);

    await s.flag();
    s.advance(10_000);

    expect(await s.flag()).toBe(false);
    expect(s.logError).toHaveBeenCalledWith(failure);
  });

  it("returns the fallback when no read has succeeded yet", async () => {
    const s = setup(true);
    s.answer(new Error("database down"));

    expect(await s.flag()).toBe(true);
  });

  it("does not read again before the TTL after a failure", async () => {
    const s = setup(true);
    s.answer(new Error("database down"), false);

    await s.flag();
    s.advance(5_000);
    expect(await s.flag()).toBe(true);
    expect(s.read).toHaveBeenCalledOnce();

    s.advance(5_000);
    expect(await s.flag()).toBe(false);
  });
});
