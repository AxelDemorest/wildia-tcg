import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

// Only the salon feed and the client session module (player-session.tsx) may import the browser
// Supabase client; the server and admin clients, and any other lib/supabase module, stay forbidden
// there (eslint.config.mjs, docs/architecture.md).
async function messagesFor(filePath: string, code: string) {
  const eslint = new ESLint();
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.filter((m) => m.ruleId === "no-restricted-imports");
}

const feed = "components/chat/salon-live-feed.tsx";
const session = "components/layout/player-session.tsx";

describe("eslint restriction on Supabase imports", () => {
  it("allows @/lib/supabase/client in salon-live-feed.tsx", async () => {
    expect(
      await messagesFor(feed, 'import { createClient } from "@/lib/supabase/client";\n'),
    ).toEqual([]);
  });

  it.each(["@/lib/supabase/server", "@/lib/supabase/admin"])(
    "forbids %s in salon-live-feed.tsx",
    async (source) => {
      const messages = await messagesFor(
        feed,
        `import * as supabase from "${source}";\nvoid supabase;\n`,
      );
      expect(messages).toHaveLength(1);
    },
  );

  it("allows @/lib/supabase/client in the client session module", async () => {
    expect(
      await messagesFor(session, 'import { createClient } from "@/lib/supabase/client";\n'),
    ).toEqual([]);
  });

  it("still forbids @/lib/supabase/client in any other component", async () => {
    const messages = await messagesFor(
      "components/chat/salon-composer.tsx",
      'import { createClient } from "@/lib/supabase/client";\nvoid createClient;\n',
    );
    expect(messages).toHaveLength(1);
  });

  it.each(["@/lib/supabase/mute-ambiance", "@/lib/supabase/server", "@/lib/supabase/admin"])(
    "forbids %s in the client session module: only the browser client is allowed",
    async (source) => {
      const messages = await messagesFor(
        session,
        `import * as supabase from "${source}";\nvoid supabase;\n`,
      );
      expect(messages).toHaveLength(1);
    },
  );
});
