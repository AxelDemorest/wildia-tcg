import { describe, expect, it, vi } from "vitest";
import { runSendSalonMessage } from "@/lib/chat/send";

// The contract under test:
//   // lib/chat/send.ts
//   runSendSalonMessage(input: unknown, deps): Promise<
//     { ok: true; entry: T } | { ok: false; error: "empty" | "too_long" | "invalid_chars"
//       | "invalid" | "unauthenticated" | "rate_limited" | "failed" }>
//   input: { body, locale } as read from FormData; deps: { getUserId, send(body, locale), logError }.
// There is no rate-limit dependency: the limit is applied by send_salon_message in SQL, which
// refuses with the message "rate_limited".

describe("runSendSalonMessage", () => {
  const input = { body: "  Salut  ", locale: "en" };
  const entry = { id: "e1", body: "Salut" };

  function makeDeps(overrides: Record<string, unknown> = {}) {
    return {
      getUserId: vi.fn(async () => "user-1" as string | null),
      send: vi.fn(async () => entry as unknown),
      logError: vi.fn<(error: unknown) => void>(() => {}),
      ...overrides,
    } as Parameters<typeof runSendSalonMessage>[1] & {
      getUserId: ReturnType<typeof vi.fn>;
      send: ReturnType<typeof vi.fn>;
      logError: ReturnType<typeof vi.fn>;
    };
  }

  it("sends the trimmed body once with the locale and answers ok with the entry", async () => {
    const deps = makeDeps();

    const result = await runSendSalonMessage(input, deps);

    expect(result).toEqual({ ok: true, entry });
    expect(deps.send).toHaveBeenCalledTimes(1);
    expect(deps.send).toHaveBeenCalledWith("Salut", "en");
  });

  it("answers the schema code, without reading the user nor sending, for an invalid body", async () => {
    const deps = makeDeps();

    const result = await runSendSalonMessage({ ...input, body: "   " }, deps);

    expect(result).toEqual({ ok: false, error: "empty" });
    expect(deps.getUserId).not.toHaveBeenCalled();
    expect(deps.send).not.toHaveBeenCalled();
  });

  it.each([["de"], ["//evil"], [undefined], [null]])(
    "answers invalid, without sending, for the locale %j",
    async (locale) => {
      const deps = makeDeps();

      const result = await runSendSalonMessage({ ...input, locale }, deps);

      expect(result).toEqual({ ok: false, error: "invalid" });
      expect(deps.send).not.toHaveBeenCalled();
    },
  );

  it("answers unauthenticated, without sending, when there is no player", async () => {
    const deps = makeDeps({ getUserId: vi.fn(async () => null) });

    const result = await runSendSalonMessage(input, deps);

    expect(result).toEqual({ ok: false, error: "unauthenticated" });
    expect(deps.send).not.toHaveBeenCalled();
  });

  it("answers rate_limited, without logging, when send_salon_message refuses with rate_limited", async () => {
    const deps = makeDeps({
      send: vi.fn(async () => {
        throw new Error("rate_limited");
      }),
    });

    const result = await runSendSalonMessage(input, deps);

    expect(result).toEqual({ ok: false, error: "rate_limited" });
    expect(deps.logError).not.toHaveBeenCalled();
  });

  it("answers failed and logs the error when send rejects for another reason, without throwing", async () => {
    const failure = new Error("connection reset");
    const deps = makeDeps({
      send: vi.fn(async () => {
        throw failure;
      }),
    });

    const result = await runSendSalonMessage(input, deps);

    expect(result).toEqual({ ok: false, error: "failed" });
    expect(deps.logError).toHaveBeenCalledWith(failure);
  });
});
