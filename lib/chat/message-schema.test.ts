import { describe, expect, it } from "vitest";
import { SALON_MESSAGE_MAX_LENGTH, salonMessageSchema } from "@/lib/chat/message-schema";

// The contract under test:
//   // lib/chat/message-schema.ts
//   SALON_MESSAGE_MAX_LENGTH = 500
//   salonMessageSchema: a Zod schema of the body typed by the player; it trims, then refuses
//   with one issue whose message is "empty", "too_long" or "invalid_chars".
// Length counts code points, as char_length does in send_salon_message.

function codeOf(value: unknown): string | null {
  const result = salonMessageSchema.safeParse(value);
  return result.success ? null : result.error.issues[0].message;
}

describe("salonMessageSchema", () => {
  it("limits a message to 500 characters", () => {
    expect(SALON_MESSAGE_MAX_LENGTH).toBe(500);
  });

  it("trims the body", () => {
    expect(salonMessageSchema.parse("  Salut  ")).toBe("Salut");
  });

  it.each([
    ["empty string", ""],
    ["only blanks", "   "],
    ["only blanks and line breaks", " \n\t "],
    ["null (FormData.get of a missing field)", null],
    ["a number", 42],
    ["undefined", undefined],
  ])("refuses %s as empty", (_label, value) => {
    expect(codeOf(value)).toBe("empty");
  });

  it("accepts 500 characters", () => {
    expect(salonMessageSchema.safeParse("a".repeat(500)).success).toBe(true);
  });

  it("refuses 501 characters as too_long", () => {
    expect(codeOf("a".repeat(501))).toBe("too_long");
  });

  it("counts an emoji as one character: 500 emoji pass", () => {
    expect(salonMessageSchema.safeParse("😀".repeat(500)).success).toBe(true);
  });

  it("refuses 501 emoji as too_long", () => {
    expect(codeOf("😀".repeat(501))).toBe("too_long");
  });

  it("accepts 500 characters surrounded by spaces, the trim comes first", () => {
    expect(salonMessageSchema.safeParse(` ${"a".repeat(500)} `).success).toBe(true);
  });

  it.each([
    ["a line break", "a\nb"],
    ["a tab", "a\tb"],
    ["a carriage return", "a\rb"],
    ["a bell character", "a\u0007b"],
    ["a null character", "a\u0000b"],
  ])("refuses %s inside the message as invalid_chars", (_label, value) => {
    expect(codeOf(value)).toBe("invalid_chars");
  });
});
