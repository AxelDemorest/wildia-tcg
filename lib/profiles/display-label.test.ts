import { describe, expect, it } from "vitest";
import { displayLabel } from "@/lib/profiles/display-label";

// The contract under test (the e-mail is gone: a name that came from the address is a leak):
//   // lib/profiles/display-label.ts
//   displayLabel(displayName: string | null | undefined, fallback: string): string

describe("displayLabel", () => {
  it.each([
    ["  Membre E2E  ", "Membre E2E"],
    ["   ", "Membre équipe"],
    ["", "Membre équipe"],
    [null, "Membre équipe"],
    [undefined, "Membre équipe"],
  ])("with name %j gives %j", (name, expected) => {
    expect(displayLabel(name, "Membre équipe")).toBe(expected);
  });

  it("keeps a name that looks like an address as chosen, and does not cut it", () => {
    expect(displayLabel("kiwi@example.test", "Joueur")).toBe("kiwi@example.test");
  });
});
