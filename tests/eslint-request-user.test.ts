import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

// A page or a component reads the session through getRequestUser (once per render); getUser, which
// calls Supabase Auth every time, stays for the Server Actions (eslint.config.mjs).
async function messagesFor(filePath: string, code: string) {
  const eslint = new ESLint();
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((m) => m.ruleId === "no-restricted-imports");
}

const getUserImport = 'import { getUser } from "@/server/auth/require-user";\nvoid getUser;\n';
const getRequestUserImport =
  'import { getRequestUser } from "@/server/auth/require-user";\nvoid getRequestUser;\n';

describe("eslint restriction on getUser", () => {
  it.each(["app/[locale]/(site)/example/page.tsx", "components/layout/example.tsx"])(
    "forbids getUser in %s",
    async (filePath) => {
      expect(await messagesFor(filePath, getUserImport)).toHaveLength(1);
    },
  );

  it("allows getRequestUser in a page", async () => {
    expect(await messagesFor("app/[locale]/(site)/example/page.tsx", getRequestUserImport)).toEqual(
      [],
    );
  });

  it("keeps getUser in a Server Action", async () => {
    expect(await messagesFor("server/actions/example.ts", getUserImport)).toEqual([]);
  });
});
