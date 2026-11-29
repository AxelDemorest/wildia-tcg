import { describe, expect, it } from "vitest";
import { PUBLISHER } from "@/lib/legal/publisher";
import { fillPlaceholders } from "@/lib/legal/placeholders";

const fields = Object.keys(PUBLISHER) as (keyof typeof PUBLISHER)[];

describe("legal placeholders", () => {
  it("replaces every occurrence of a token and of a second token", () => {
    const [first, second] = fields;
    const text = `a {{publisher.${first}}} b {{publisher.${second}}} c {{publisher.${first}}}`;

    expect(fillPlaceholders(text)).toBe(
      `a ${PUBLISHER[first]} b ${PUBLISHER[second]} c ${PUBLISHER[first]}`,
    );
  });

  it("throws an error naming an unknown token", () => {
    expect(() => fillPlaceholders("Fax : {{publisher.fax}}")).toThrow(/publisher\.fax/);
  });

  it("throws an error naming a token with a misspelled namespace instead of leaving it raw", () => {
    expect(() => fillPlaceholders("Nom : {{publsher.name}}")).toThrow(/publsher\.name/);
  });
});
