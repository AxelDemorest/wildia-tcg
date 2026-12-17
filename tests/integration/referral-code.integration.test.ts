/**
 * The Code de parrainage (CYR-123): every new Compte joueur gets an opaque, unique code on
 * creation, whatever its sign-up path, and the backfill gives one to the accounts that predate
 * it. Who can read and write the table is in security-matrix.integration.test.ts. Runs against
 * the local Supabase: npm run test:integration (see docs/testing.md).
 */
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { signUpLikeTheApp } from "./app-sign-up";
import {
  admin,
  cleanup,
  createPlayer,
  referralCodeOf,
  runRolledBack,
  signUpPublicly,
  sql,
  uniqueName,
} from "./supabase";

afterAll(cleanup);

const CODE_FORMAT = /^[2-9A-HJ-NP-Z]{8}$/;

describe("the Code de parrainage of a new account", () => {
  it("is one opaque row of 8 characters, neither the pseudo nor the e-mail, for an e-mail sign-up", async () => {
    const email = `test-${randomUUID()}@example.test`;
    const displayName = uniqueName("Ada");

    const result = await signUpLikeTheApp({
      locale: "fr",
      email,
      password: randomUUID(),
      displayName,
    });
    if (!result.ok || result.state !== "check_email") throw new Error("sign-up refused");

    const { data, error } = await admin
      .from("referral_codes")
      .select("code")
      .eq("user_id", result.accountId);
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    const code = data![0].code;
    expect(code).toMatch(CODE_FORMAT);
    expect(displayName.toUpperCase()).not.toContain(code);
    expect(email.toUpperCase()).not.toContain(code);
  });

  it("is still given when the pseudo is already taken in another case and the trigger falls back to no pseudo", async () => {
    const name = uniqueName("Ada");
    await createPlayer({ display_name: name });

    // Not through the app's sign-up, which would refuse the pseudo: straight to Supabase Auth.
    const account = await signUpPublicly({ data: { display_name: name.toUpperCase() } });

    const { data, error } = await admin
      .from("profiles")
      .select("display_name")
      .eq("id", account.id)
      .single();
    expect(error).toBeNull();
    expect(data?.display_name).toBeNull();
    expect(await referralCodeOf(account.id)).toMatch(CODE_FORMAT);
  });

  it("is refused with 23505 when the service role sets it to the code of another account, both codes staying unchanged", async () => {
    const [first, second] = await Promise.all([createPlayer(), createPlayer()]);
    const firstCode = await referralCodeOf(first.id);
    const secondCode = await referralCodeOf(second.id);
    expect(firstCode).toMatch(CODE_FORMAT);
    expect(secondCode).toMatch(CODE_FORMAT);

    const { error } = await admin
      .from("referral_codes")
      .update({ code: firstCode })
      .eq("user_id", second.id);

    expect(error?.code).toBe("23505");
    expect(await referralCodeOf(first.id)).toBe(firstCode);
    expect(await referralCodeOf(second.id)).toBe(secondCode);
  });
});

describe("private.backfill_referral_codes()", () => {
  it("gives a code to an account that has none and leaves the code of an account that has one", async () => {
    const [without, withCode] = await Promise.all([createPlayer(), createPlayer()]);
    const kept = await referralCodeOf(withCode.id);
    expect(kept).toMatch(CODE_FORMAT);
    // An account of before the migration has no row.
    const deleted = await admin.from("referral_codes").delete().eq("user_id", without.id);
    expect(deleted.error).toBeNull();
    expect(await referralCodeOf(without.id)).toBeNull();

    sql(
      "with run as (select private.backfill_referral_codes()) select count(*)::int as runs from run",
    );

    expect(await referralCodeOf(without.id)).toMatch(CODE_FORMAT);
    expect(await referralCodeOf(withCode.id)).toBe(kept);
  });
});

/** SQL that inserts an Auth user (its profile and code come from handle_new_user). */
function insertUser(id: string) {
  return `insert into auth.users (
    instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', ${id}, 'authenticated', 'authenticated',
    'rc-' || ${id} || '@example.test', now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', ''
  );`;
}

describe("the creation of an account when the generated code is already held", () => {
  it("still succeeds: the new account gets the next code and the holder keeps theirs (rolled back)", () => {
    runRolledBack(
      `a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); held text; got text; n int;`,
      `
      ${insertUser("a")}
      select code into held from public.referral_codes where user_id = a;
      if held is null then raise exception 'CHECK the holder got no code'; end if;

      create table public.zz_referral_calls (n int);
      execute format(
        $fn$ create or replace function private.new_referral_code() returns text
        language plpgsql as $body$
        declare c int;
        begin
          select count(*) into c from public.zz_referral_calls;
          insert into public.zz_referral_calls values (1);
          if c = 0 then return %L; end if;
          return 'Z' || substr(translate(upper(md5(random()::text)), '01', '23'), 1, 7);
        end $body$ $fn$, held);

      ${insertUser("b")}
      select code into got from public.referral_codes where user_id = b;
      if got is null or got = held then raise exception 'CHECK the new account got %', got; end if;
      select count(*) into n from public.referral_codes where user_id = a and code = held;
      if n <> 1 then raise exception 'CHECK the holder lost their code'; end if;
      `,
    );
  });
});
