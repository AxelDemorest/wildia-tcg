import { z } from "zod";

export const SALON_MESSAGE_MAX_LENGTH = 500;

/** Control characters, line breaks and tabs included; send_salon_message refuses the same set. */
const CONTROL_CHARACTERS = /\p{Cc}/u;

/** The body a player types: trimmed (as send_salon_message does), then 1 to 500 code points, no control character. */
export const salonMessageSchema = z
  .string("empty")
  .trim()
  .min(1, "empty")
  .refine((body) => Array.from(body).length <= SALON_MESSAGE_MAX_LENGTH, "too_long")
  .refine((body) => !CONTROL_CHARACTERS.test(body), "invalid_chars");
