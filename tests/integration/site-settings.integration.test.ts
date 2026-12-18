/**
 * Coming-soon mode in site_settings and its write function, through the public API (CYR-133).
 * Runs against the local Supabase: npm run test:integration (see docs/testing.md).
 *
 * site_settings is global: every test that changes the mode puts the original one back. The
 * history rows of the test accounts go away in cleanup().
 */
import { afterAll, describe, expect, it } from "vitest";
import {
  addTeamMember,
  admin,
  cleanup,
  createPlayer,
  sql,
  uniqueName,
  visitor,
  type Player,
} from "./supabase";

afterAll(cleanup);

async function comingSoon(): Promise<boolean> {
  const { data, error } = await admin.from("site_settings").select("coming_soon").single();
  if (error) throw error;
  return data.coming_soon;
}

/** Sets the mode without a history row, to arrange or put back a state. */
async function setComingSoon(value: boolean): Promise<void> {
  const { error } = await admin.from("site_settings").update({ coming_soon: value }).eq("id", true);
  if (error) throw error;
}

/** Runs a test body with the mode put back afterwards. */
async function restoringMode(body: (original: boolean) => Promise<void>) {
  const original = await comingSoon();
  try {
    await body(original);
  } finally {
    await setComingSoon(original);
  }
}

/** The function under test, called as the server does (service role). */
function setMode(value: boolean, authorId: string, restoredFrom: number | null = null) {
  return admin.rpc("admin_set_coming_soon", {
    p_value: value,
    p_author_id: authorId,
    p_restored_from: restoredFrom,
  });
}

async function historyOf(authorId: string) {
  const { data, error } = await admin
    .from("admin_setting_changes")
    .select("id, scope, target, field, old_value, new_value, author_id, restored_from")
    .eq("author_id", authorId)
    .order("id");
  if (error) throw error;
  return data;
}

async function superAdmin(): Promise<Player> {
  const member = await createPlayer({ display_name: uniqueName("Chef site") });
  await addTeamMember(member.id, "super_admin");
  return member;
}

describe("site_settings", () => {
  it("holds a single row", () => {
    const [row] = sql<{ rows: number }>("select count(*)::int as rows from public.site_settings");

    expect(row).toEqual({ rows: 1 });
  });

  it("refuses a second row", async () => {
    const { error } = await admin.from("site_settings").insert({ id: false, coming_soon: true });

    // The check on id: the only row is the one whose id is true.
    expect(error?.code).toBe("23514");
  });

  it("lets a visitor and a signed-in player read the mode", async () => {
    const player = await createPlayer();

    for (const client of [visitor, player.client]) {
      const { data, error } = await client.from("site_settings").select("coming_soon").single();
      expect(error).toBeNull();
      expect(data?.coming_soon).toBe(await comingSoon());
    }
  });

  // Would catch: a grant or a policy that lets a client open or close the site.
  it.each([
    ["a visitor", "insert"],
    ["a visitor", "update"],
    ["a visitor", "delete"],
    ["a signed-in super_admin", "insert"],
    ["a signed-in super_admin", "update"],
    ["a signed-in super_admin", "delete"],
  ] as const)("%s cannot %s it", async (who, operation) => {
    await restoringMode(async (original) => {
      const client = who === "a visitor" ? visitor : (await superAdmin()).client;
      const table = () => client.from("site_settings");

      const result = await {
        insert: () => table().insert({ id: true, coming_soon: !original }),
        update: () => table().update({ coming_soon: !original }).eq("id", true),
        delete: () => table().delete().eq("id", true),
      }[operation]();

      expect(result.error?.code).toBe("42501");
      expect(await comingSoon()).toBe(original);
    });
  });
});

describe("admin_set_coming_soon", () => {
  it("changes the mode and adds one history row in the same transaction", async () => {
    await restoringMode(async (original) => {
      const author = await superAdmin();

      const { data, error } = await setMode(!original, author.id);

      expect(error).toBeNull();
      expect(await comingSoon()).toBe(!original);
      const rows = await historyOf(author.id);
      expect(rows).toEqual([
        {
          id: data,
          scope: "site_settings",
          target: "coming_soon",
          field: null,
          old_value: original,
          new_value: !original,
          author_id: author.id,
          restored_from: null,
        },
      ]);
    });
  });

  it("writes nothing and returns null when the mode is the current one", async () => {
    await restoringMode(async (original) => {
      const author = await superAdmin();

      const { data, error } = await setMode(original, author.id);

      expect(error).toBeNull();
      expect(data).toBeNull();
      expect(await historyOf(author.id)).toEqual([]);
    });
  });

  it("records the row a restore puts back", async () => {
    await restoringMode(async (original) => {
      const author = await superAdmin();
      const { data: changeId } = await setMode(!original, author.id);

      const { error } = await setMode(original, author.id, changeId);

      expect(error).toBeNull();
      expect(await comingSoon()).toBe(original);
      const rows = await historyOf(author.id);
      expect(rows.map((row) => row.restored_from)).toEqual([null, changeId]);
    });
  });

  it.each([
    ["a visitor", () => visitor],
    ["a signed-in super_admin", null],
  ] as const)("cannot be called by %s", async (_who, clientOf) => {
    await restoringMode(async (original) => {
      const member = await superAdmin();
      const client = clientOf ? clientOf() : member.client;

      const { error } = await client.rpc("admin_set_coming_soon", {
        p_value: !original,
        p_author_id: member.id,
        p_restored_from: null,
      });

      expect(error?.code).toBe("42501");
      expect(await comingSoon()).toBe(original);
    });
  });
});
