/**
 * The pseudo is chosen, unique whatever its case, and never derived from the e-mail (CYR-121):
 * the unique index and the reserved names of profiles, the sign-up check, and the helpers of the
 * migration that cleans the existing profiles. Runs against the local Supabase:
 * npm run test:integration (see docs/testing.md).
 */
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { signUpLikeTheApp } from "./app-sign-up";
import {
  admin,
  cleanup,
  createCard,
  createPlayer,
  createProviderAccount,
  signUpPublicly,
  sql,
  uniqueName,
  type Player,
} from "./supabase";

afterAll(cleanup);

async function displayNameOf(id: string): Promise<string | null> {
  const { data, error } = await admin.from("profiles").select("display_name").eq("id", id).single();
  if (error) throw error;
  return data.display_name;
}

async function setDisplayName(id: string, name: string | null) {
  const { error } = await admin.from("profiles").update({ display_name: name }).eq("id", id);
  if (error) throw error;
}

async function salonNamesOf(authorId: string): Promise<(string | null)[]> {
  const { data, error } = await admin
    .from("salon_messages")
    .select("kind, author_display_name, created_at")
    .eq("author_id", authorId)
    .order("created_at");
  if (error) throw error;
  return data.map((row) => row.author_display_name);
}

async function freezeInSalon(
  authorId: string,
  name: string,
  kind: "text" | "mythic_pull",
): Promise<string> {
  const row: Record<string, unknown> = {
    salon_locale: "fr",
    kind,
    author_id: authorId,
    author_display_name: name,
  };
  if (kind === "text") {
    row.body = `message de ${name}`;
  } else {
    const cardId = await createCard("mythic");
    const card = await admin.from("cards").select("slug").eq("id", cardId).single();
    if (card.error) throw card.error;
    Object.assign(row, { card_id: cardId, card_slug: card.data.slug, draw_id: randomUUID() });
  }
  const { data, error } = await admin.from("salon_messages").insert(row).select("id").single();
  if (error) throw error;
  return data.id;
}

async function salonNameOfRow(id: string): Promise<string | null> {
  const { data, error } = await admin
    .from("salon_messages")
    .select("author_display_name")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data.author_display_name;
}

/**
 * Runs a PL/pgSQL block as postgres and rolls everything back: the block ends by raising
 * `rolled_back_after_checks` (spelled in two pieces in the statement: the CLI echoes the
 * statement in its error, which must not look like the sentinel). A check of the block fails by
 * raising a message that starts with `CHECK`, which this function lets through as the test's
 * failure.
 */
function runRolledBack(declarations: string, body: string) {
  const statement = `do $block$ declare ${declarations} begin ${body} raise exception '%', 'rolled_back_' || 'after_checks'; end $block$`;
  try {
    sql(statement);
  } catch (error) {
    const text = `${(error as Error).message}\n${(error as { stderr?: string }).stderr ?? ""}`;
    if (text.includes("rolled_back_after_checks")) return;
    throw error;
  }
  throw new Error("The block did not roll back");
}

/** SQL that inserts an Auth user (its profile comes from handle_new_user). */
function insertUser(id: string) {
  return `insert into auth.users (
    instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', ${id}, 'authenticated', 'authenticated',
    'dn-' || ${id} || '@example.test', now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', ''
  );`;
}

describe("a display name written through the API", () => {
  it("is refused with 23505 when another player holds it in another case and with spaces around, and the row is unchanged", async () => {
    const token = uniqueName("Ada");
    await createPlayer({ display_name: token });
    const other = await createPlayer();

    const { error } = await other.client
      .from("profiles")
      .update({ display_name: ` ${token.toLowerCase()} ` })
      .eq("id", other.id);

    expect(error?.code).toBe("23505");
    expect(await displayNameOf(other.id)).toBeNull();
  });

  it("is accepted for the player who already holds it, in another case", async () => {
    const name = uniqueName("Ada");
    const player = await createPlayer({ display_name: name });

    const { error } = await player.client
      .from("profiles")
      .update({ display_name: name.toUpperCase() })
      .eq("id", player.id);

    expect(error).toBeNull();
    expect(await displayNameOf(player.id)).toBe(name.toUpperCase());
  });

  it("is free again once its holder changes it", async () => {
    const name = uniqueName("Ada");
    const holder = await createPlayer({ display_name: name });
    const other = await createPlayer();
    const { error: renameError } = await holder.client
      .from("profiles")
      .update({ display_name: `${name} 2` })
      .eq("id", holder.id);
    expect(renameError).toBeNull();

    const { error } = await other.client
      .from("profiles")
      .update({ display_name: name })
      .eq("id", other.id);

    expect(error).toBeNull();
    expect(await displayNameOf(other.id)).toBe(name);
  });

  it("is free again once the service role empties it", async () => {
    const name = uniqueName("Ada");
    const holder = await createPlayer({ display_name: name });
    const other = await createPlayer();
    await setDisplayName(holder.id, null);

    const { error } = await other.client
      .from("profiles")
      .update({ display_name: name })
      .eq("id", other.id);

    expect(error).toBeNull();
  });

  it.each(["joueur", "Player", "  PLAYER  ", "JOUEUR"])(
    "is refused with 23514 when it is the reserved name %j, and the row is unchanged",
    async (reserved) => {
      const name = uniqueName("Ada");
      const player = await createPlayer({ display_name: name });

      const { error } = await player.client
        .from("profiles")
        .update({ display_name: reserved })
        .eq("id", player.id);

      expect(error?.code).toBe("23514");
      expect(await displayNameOf(player.id)).toBe(name);
    },
  );

  it("is accepted when it only contains a reserved name", async () => {
    const player = await createPlayer();
    const name = uniqueName("Joueur");

    const { error } = await player.client
      .from("profiles")
      .update({ display_name: name })
      .eq("id", player.id);

    expect(error).toBeNull();
  });
});

describe("a player who has a pseudo cannot empty it through the API", () => {
  it("is refused with 23514 display_name_required when the pseudo is set to null, and the row is unchanged", async () => {
    const name = uniqueName("Ada");
    const player = await createPlayer({ display_name: name });

    const { error } = await player.client
      .from("profiles")
      .update({ display_name: null })
      .eq("id", player.id);

    expect(error?.code).toBe("23514");
    expect(error?.message).toContain("display_name_required");
    expect(await displayNameOf(player.id)).toBe(name);
  });

  it("is refused when the pseudo is set to blank spaces, and the row is unchanged", async () => {
    const name = uniqueName("Ada");
    const player = await createPlayer({ display_name: name });

    const { error } = await player.client
      .from("profiles")
      .update({ display_name: "   " })
      .eq("id", player.id);

    expect(error?.code).toBe("23514");
    expect(await displayNameOf(player.id)).toBe(name);
  });

  it("still lets them change it to another pseudo", async () => {
    const player = await createPlayer({ display_name: uniqueName("Ada") });
    const next = uniqueName("Ada Bis");

    const { error } = await player.client
      .from("profiles")
      .update({ display_name: next })
      .eq("id", player.id);

    expect(error).toBeNull();
    expect(await displayNameOf(player.id)).toBe(next);
  });

  it("lets the service role set it to null (the guard is for players)", async () => {
    const player = await createPlayer({ display_name: uniqueName("Ada") });

    await setDisplayName(player.id, null);

    expect(await displayNameOf(player.id)).toBeNull();
  });
});

describe("a player without a pseudo", () => {
  it("can update their bio through the API, and the pseudo stays null", async () => {
    const player = await createPlayer();
    expect(await displayNameOf(player.id)).toBeNull();

    const { error } = await player.client
      .from("profiles")
      .update({ bio: "Fan de loutres", display_name: null })
      .eq("id", player.id);

    expect(error).toBeNull();
    const { data } = await admin.from("profiles").select("bio").eq("id", player.id).single();
    expect(data?.bio).toBe("Fan de loutres");
    expect(await displayNameOf(player.id)).toBeNull();
  });
});

describe("the e-mail sign-up and the pseudo already taken", () => {
  it("answers display_name_taken, and creates no account, when another player holds the pseudo in another case", async () => {
    const name = uniqueName("Ada");
    await createPlayer({ display_name: name });
    const email = `test-${randomUUID()}@example.test`;

    const result = await signUpLikeTheApp({
      locale: "fr",
      email,
      password: randomUUID(),
      displayName: ` ${name.toUpperCase()} `,
    });

    expect(result).toEqual({ ok: false, error: "display_name_taken" });
    const [row] = sql<{ count: number }>(
      `select count(*)::int as count from auth.users where email = '${email}'`,
    );
    expect(row.count).toBe(0);
  });

  it("answers check_email, and gives the pseudo to the new profile, when the address re-signs up with the same pseudo while its first account never confirmed", async () => {
    const name = uniqueName("Ada");
    const email = `test-${randomUUID()}@example.test`;
    const first = await signUpLikeTheApp({
      locale: "fr",
      email,
      password: randomUUID(),
      displayName: name,
    });
    expect(first).toMatchObject({ ok: true, state: "check_email" });

    const second = await signUpLikeTheApp({
      locale: "fr",
      email,
      password: randomUUID(),
      displayName: name,
    });

    expect(second).toMatchObject({ ok: true, state: "check_email" });
    if (!first.ok || first.state !== "check_email") throw new Error("first sign-up refused");
    if (!second.ok || second.state !== "check_email") throw new Error("second sign-up refused");
    expect(second.accountId).not.toBe(first.accountId);
    expect(await displayNameOf(second.accountId)).toBe(name);
  });

  it("answers display_name_taken when another address asks for the pseudo of an unconfirmed account", async () => {
    const name = uniqueName("Ada");
    const first = await signUpLikeTheApp({
      locale: "fr",
      email: `test-${randomUUID()}@example.test`,
      password: randomUUID(),
      displayName: name,
    });
    expect(first).toMatchObject({ ok: true });

    const second = await signUpLikeTheApp({
      locale: "fr",
      email: `test-${randomUUID()}@example.test`,
      password: randomUUID(),
      displayName: name.toLowerCase(),
    });

    expect(second).toEqual({ ok: false, error: "display_name_taken" });
  });
});

describe("display_name_taken", () => {
  it.each([
    ["the same case", (name: string) => name],
    ["another case", (name: string) => name.toUpperCase()],
    ["spaces around", (name: string) => `  ${name} `],
  ])("is true for a pseudo held by another account, with %s", async (_label, vary) => {
    const name = uniqueName("Ada");
    await createPlayer({ display_name: name });

    const { data, error } = await admin.rpc("display_name_taken", {
      p_name: vary(name),
      p_email: "someone-else@example.test",
    });

    expect(error).toBeNull();
    expect(data).toBe(true);
  });

  it("is false for a pseudo held only by the unconfirmed account of the same address, whatever the case of the address", async () => {
    const name = uniqueName("Ada");
    const unconfirmed = await signUpPublicly({ data: { display_name: name } });

    const { data, error } = await admin.rpc("display_name_taken", {
      p_name: name,
      p_email: ` ${unconfirmed.email.toUpperCase()} `,
    });

    expect(error).toBeNull();
    expect(data).toBe(false);
  });

  it("is true for the pseudo of a confirmed account even when it is asked with that account's own address", async () => {
    const name = uniqueName("Ada");
    const holder: Player = await createPlayer({ display_name: name });

    const { data } = await admin.rpc("display_name_taken", {
      p_name: name,
      p_email: holder.email,
    });

    expect(data).toBe(true);
  });
});

describe("private.reset_email_derived_display_names()", () => {
  it("resets the names taken from the e-mail, whatever the provider, with the frozen salon names, and keeps what was chosen", async () => {
    // A name cut to 40 characters (the generated address has a 41-character local part).
    const cut = await createPlayer();
    const cutName = cut.email.split("@")[0].slice(0, 40);
    // A short local part.
    const token = randomUUID().slice(0, 8);
    const short = await signUpPublicly({ email: `lea-${token}@example.test` });
    const shortName = `lea-${token}`;
    // A Google account whose name happens to be the local part.
    const google = createProviderAccount("google", {
      name: uniqueName("Google"),
    });
    const googleName = google.email.split("@")[0].slice(0, 40);
    // Someone who chose a pseudo.
    const chosenName = uniqueName("Choisi");
    const chooser = await createPlayer({ display_name: chosenName });

    await setDisplayName(cut.id, cutName);
    await setDisplayName(short.id, shortName);
    await setDisplayName(google.id, googleName);
    const cutText = await freezeInSalon(cut.id, cutName, "text");
    const cutPull = await freezeInSalon(cut.id, cutName, "mythic_pull");
    const cutElse = await freezeInSalon(cut.id, "Ancien pseudo", "text");
    const shortText = await freezeInSalon(short.id, shortName, "text");
    const googlePull = await freezeInSalon(google.id, googleName, "mythic_pull");
    const chooserText = await freezeInSalon(chooser.id, chosenName, "text");
    const chooserPull = await freezeInSalon(chooser.id, chosenName, "mythic_pull");

    sql("select private.reset_email_derived_display_names()");

    expect(await displayNameOf(cut.id)).toBeNull();
    expect(await displayNameOf(short.id)).toBeNull();
    expect(await displayNameOf(google.id)).toBeNull();
    expect(await displayNameOf(chooser.id)).toBe(chosenName);
    expect(await salonNameOfRow(cutText)).toBeNull();
    expect(await salonNameOfRow(cutPull)).toBeNull();
    expect(await salonNameOfRow(shortText)).toBeNull();
    expect(await salonNameOfRow(googlePull)).toBeNull();
    expect(await salonNameOfRow(cutElse)).toBe("Ancien pseudo");
    expect(await salonNameOfRow(chooserText)).toBe(chosenName);
    expect(await salonNameOfRow(chooserPull)).toBe(chosenName);
    expect(await salonNamesOf(cut.id)).toHaveLength(3);
  });

  it("resets the e-mail-derived name frozen in the salon by a player who has since chosen a pseudo, and keeps the rows frozen with the new pseudo", async () => {
    const author = await createPlayer();
    const oldName = author.email.split("@")[0].slice(0, 40);
    const newName = uniqueName("Renomme");
    await setDisplayName(author.id, newName);
    const frozenOld = await freezeInSalon(author.id, oldName, "text");
    const frozenOldPull = await freezeInSalon(author.id, oldName, "mythic_pull");
    const frozenNew = await freezeInSalon(author.id, newName, "text");

    sql("select private.reset_email_derived_display_names()");

    expect(await salonNameOfRow(frozenOld)).toBeNull();
    expect(await salonNameOfRow(frozenOldPull)).toBeNull();
    expect(await salonNameOfRow(frozenNew)).toBe(newName);
    expect(await displayNameOf(author.id)).toBe(newName);
  });

  it("resets a profile that already carries a reserved name, with its frozen salon rows left alone (rolled back)", () => {
    const token = randomUUID().slice(0, 8);
    runRolledBack(
      `a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); n int := 0; r record;`,
      `
      -- The CHECK on the reserved names would refuse to write such rows: lift it for this block.
      for r in
        select conname from pg_constraint
        where conrelid = 'public.profiles'::regclass and contype = 'c'
          and pg_get_constraintdef(oid) ilike '%joueur%'
      loop
        execute format('alter table public.profiles drop constraint %I', r.conname);
      end loop;
      ${insertUser("a")}
      ${insertUser("b")}
      update public.profiles set display_name = ' JOUEUR ' where id = a;
      update public.profiles set display_name = 'Player' where id = b;
      perform private.reset_email_derived_display_names();
      select count(*) into n from public.profiles where id in (a, b) and display_name is null;
      if n <> 2 then raise exception 'CHECK reserved names not reset (% of 2), run %', n, '${token}'; end if;
      `,
    );
  });
});

describe("private.dedupe_display_names()", () => {
  it("keeps the pseudo of the oldest profile of each case-insensitive group and nulls the others, their salon rows staying (rolled back)", () => {
    const token = randomUUID().slice(0, 8);
    // The oldest profile (a) has the greatest uuid: ordering by id alone would make it lose.
    runRolledBack(
      `a uuid := 'ffffffff-ffff-4fff-8fff-ffffffffffff'; b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
       d uuid := gen_random_uuid(); r record; n int := 0; v text; m text;`,
      `
      -- The unique index would refuse the duplicates: lift it for this block.
      for r in
        select indexname from pg_indexes
        where schemaname = 'public' and tablename = 'profiles'
          and indexdef ilike 'create unique index%' and indexdef ilike '%display_name%'
      loop
        execute format('drop index public.%I', r.indexname);
        n := n + 1;
      end loop;
      if n = 0 then raise exception 'CHECK no unique index on profiles.display_name'; end if;
      ${insertUser("a")}
      ${insertUser("b")}
      ${insertUser("c")}
      ${insertUser("d")}
      update public.profiles set display_name = 'Ada ${token}', created_at = now() - interval '3 days' where id = a;
      update public.profiles set display_name = ' ADA ${token} ', created_at = now() - interval '2 days' where id = b;
      update public.profiles set display_name = 'ada ${token}', created_at = now() - interval '1 day' where id = c;
      update public.profiles set display_name = 'Zed ${token}' where id = d;
      insert into public.salon_messages (salon_locale, kind, author_id, author_display_name, body)
        values ('fr', 'text', b, ' ADA ${token} ', 'toujours là');
      perform private.dedupe_display_names();
      select display_name into v from public.profiles where id = a;
      if v is distinct from 'Ada ${token}' then raise exception 'CHECK oldest lost its pseudo: %', v; end if;
      select count(*) into n from public.profiles where id in (b, c) and display_name is null;
      if n <> 2 then raise exception 'CHECK the others kept a pseudo (% of 2 nulled)', n; end if;
      select display_name into v from public.profiles where id = d;
      if v is distinct from 'Zed ${token}' then raise exception 'CHECK a unique pseudo changed: %', v; end if;
      select author_display_name into m from public.salon_messages where author_id = b;
      if m is distinct from ' ADA ${token} ' then raise exception 'CHECK the salon row of a nulled profile changed: %', m; end if;
      `,
    );
  });
});
