import { z } from "zod";
import { salonMessageSchema } from "@/lib/chat/message-schema";
import type { SalonLocale } from "@/lib/chat/salon";

const localeSchema = z.enum(["fr", "en"]);

export type SendSalonMessageDeps<T> = {
  getUserId: () => Promise<string | null>;
  /** Throws an Error carrying the message of send_salon_message when it refuses. */
  send: (body: string, locale: SalonLocale) => Promise<T>;
  logError: (error: unknown) => void;
};

export type SalonSendErrorCode =
  | "empty"
  | "too_long"
  | "invalid_chars"
  | "invalid"
  | "unauthenticated"
  | "rate_limited"
  | "failed";

export type SendSalonMessageOutcome<T> =
  { ok: true; entry: T } | { ok: false; error: SalonSendErrorCode };

type SchemaCode = "empty" | "too_long" | "invalid_chars";

function isSchemaCode(message: string): message is SchemaCode {
  return message === "empty" || message === "too_long" || message === "invalid_chars";
}

/** Orchestrates the sending of a salon message; dependencies are injected so it runs without Next nor Supabase. */
export async function runSendSalonMessage<T>(
  input: { body?: unknown; locale?: unknown },
  deps: SendSalonMessageDeps<T>,
): Promise<SendSalonMessageOutcome<T>> {
  const body = salonMessageSchema.safeParse(input.body);
  if (!body.success) {
    const code = body.error.issues[0].message;
    return { ok: false, error: isSchemaCode(code) ? code : "invalid" };
  }

  const locale = localeSchema.safeParse(input.locale);
  if (!locale.success) return { ok: false, error: "invalid" };

  const userId = await deps.getUserId();
  if (!userId) return { ok: false, error: "unauthenticated" };

  try {
    return { ok: true, entry: await deps.send(body.data, locale.data) };
  } catch (e) {
    // The limit is applied by send_salon_message, which refuses with this exact message.
    if (e instanceof Error && e.message === "rate_limited") {
      return { ok: false, error: "rate_limited" };
    }
    deps.logError(e);
    return { ok: false, error: "failed" };
  }
}
