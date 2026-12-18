/**
 * The deletion of a player account by its holder (CYR-105): the SQL function the server calls
 * (delete_player_account, service role only), through the public API.
 * Runs against the local Supabase: npm run test:integration (see docs/testing.md).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseBoosterShopOffer } from "@/lib/boosters/shop";
import {
  addTeamMember,
  admin,
  cleanup,
  createBooster,
  createCard,
  createPlayer,
  createProviderAccount,
  grantCard,
  giveCoins,
  setShopSlot,
  sql,
  uniqueName,
  waitForShopWindowMargin,
  withOnlySuperAdmins,
  type Player,
} from "./supabase";

afterAll(cleanup);

/** The function under test, called as the server does (service role). */
function deleteAccount(userId: string) {
  return admin.rpc("delete_player_account", { p_user_id: userId });
}

/**
 * Every public column holding a foreign key to auth.users(id) or profiles(id), from the
 * Postgres catalog, so a table added later is covered without touching this test.
 */
function referencingColumns(): { table: string; column: string }[] {
  return sql<{ table_name: string; column_name: string }>(
    `select c.conrelid::regclass::text as table_name, a.attname as column_name
     from pg_constraint c
     join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
     join pg_class t on t.oid = c.conrelid
     join pg_namespace n on n.oid = t.relnamespace
     where c.contype = 'f'
       and n.nspname = 'public'
       and c.confrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
     order by 1, 2`,
  ).map((row) => ({ table: row.table_name, column: row.column_name }));
}

/** How many rows of each referencing column hold the account's id, as "table.column": count. */
function referencesTo(userId: string): Record<string, number> {
  const columns = referencingColumns();
  const rows = sql<{ key: string; total: number }>(
    columns
      .map(
        ({ table, column }) =>
          `select '${table}.${column}' as key, count(*)::int as total from ${table} where ${column} = '${userId}'`,
      )
      .join(" union all "),
  );
  return Object.fromEntries(rows.map((row) => [row.key, row.total]));
}

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

describe("delete_player_account", () => {
  beforeAll(() => waitForShopWindowMargin(30), 45_000);

  it("removes the account and every row referencing it, whatever the player did, and spares another player", async () => {
    const player = await createPlayer({ display_name: uniqueName("A supprimer") });
    const other = await createPlayer({ display_name: uniqueName("Reste") });
    const admins = await createPlayer();
    const bannerPath = `${player.id}/banner.png`;

    try {
      // A moderator role.
      await addTeamMember(player.id, "moderator");
      // Coins: a ledger row, and a grant received through admin_grant_coins.
      await giveCoins(player.id, 1000);
      const received = await admin.rpc("admin_grant_coins", {
        p_user_id: player.id,
        p_amount: 50,
        p_author_id: admins.id,
      });
      expect(received.error).toBeNull();
      // A grant the player wrote: its author_id is set to null with the account, the row stays.
      const written = await admin.rpc("admin_grant_coins", {
        p_user_id: other.id,
        p_amount: 7,
        p_author_id: player.id,
      });
      expect(written.error).toBeNull();
      // A Parrainage as filleul of `admins`, and another one as parrain of `other` (CYR-124).
      const asReferee = await admin
        .from("referrals")
        .insert({ referee_id: player.id, referrer_id: admins.id });
      expect(asReferee.error).toBeNull();
      const asReferrer = await admin
        .from("referrals")
        .insert({ referee_id: other.id, referrer_id: player.id });
      expect(asReferrer.error).toBeNull();
      // An opened emplacement: draw_logs, booster_shop_slots, and the cards it drew.
      await createCard("rare");
      const boosterId = await createBooster({ rare: 1 }, 100, true, 5, 0);
      const { data: offer, error: offerError } = await player.client.rpc("get_booster_shop_offer");
      if (offerError) throw offerError;
      const { windowIndex } = parseBoosterShopOffer(offer);
      await setShopSlot(player.id, windowIndex, 0, boosterId);
      const opened = await player.client.rpc("open_booster_shop_slot", {
        p_window_index: windowIndex,
        p_slot_index: 0,
      });
      expect(opened.error).toBeNull();
      // A card granted, and shown in a showcase slot.
      const cardId = await createCard("common");
      await grantCard(player.id, cardId);
      const showcase = await admin
        .from("profile_showcase_slots")
        .upsert({ profile_id: player.id, slot: 1, card_id: cardId });
      expect(showcase.error).toBeNull();
      // A message in the salon, written through the player's own session.
      const said = await player.client.rpc("send_salon_message", {
        p_body: "Avant de partir",
        p_locale: "fr",
      });
      expect(said.error).toBeNull();
      // A banner uploaded by their own session.
      const upload = await player.client.storage
        .from("profile-banners")
        .upload(bannerPath, png, { contentType: "image/png" });
      expect(upload.error).toBeNull();

      // The arrangement really put rows in each of the tables looked at below.
      const before = referencesTo(player.id);
      for (const key of [
        "profiles.id",
        "team_members.user_id",
        "currency_ledger.user_id",
        "admin_coin_grants.user_id",
        "admin_coin_grants.author_id",
        "draw_logs.user_id",
        "booster_shop_slots.user_id",
        "user_cards.user_id",
        "user_card_grants.user_id",
        "profile_showcase_slots.profile_id",
        "salon_messages.author_id",
        "referrals.referee_id",
        "referrals.referrer_id",
        // Recorded by createPlayer, as for any account.
        "legal_acceptances.user_id",
      ]) {
        expect(before[key], key).toBeGreaterThan(0);
      }

      const { error } = await deleteAccount(player.id);

      expect(error).toBeNull();
      const after = referencesTo(player.id);
      expect(Object.keys(after).length).toBe(Object.keys(before).length);
      expect(Object.fromEntries(Object.entries(after).filter(([, total]) => total > 0))).toEqual(
        {},
      );
      const gone = await admin.auth.admin.getUserById(player.id);
      expect(gone.data.user).toBeNull();

      // The grant the player wrote stays, with no author.
      const { data: kept, error: keptError } = await admin
        .from("admin_coin_grants")
        .select("author_id, amount")
        .eq("user_id", other.id);
      expect(keptError).toBeNull();
      expect(kept).toEqual([{ author_id: null, amount: 7 }]);

      // The Parrainage of the deleted filleul is gone; the one of its own filleul stays, pending,
      // with no parrain.
      const asRefereeAfter = await admin.from("referrals").select("id").eq("referee_id", player.id);
      expect(asRefereeAfter.error).toBeNull();
      expect(asRefereeAfter.data).toEqual([]);
      const keptReferral = await admin
        .from("referrals")
        .select("referrer_id, rewarded_at")
        .eq("referee_id", other.id);
      expect(keptReferral.error).toBeNull();
      expect(keptReferral.data).toEqual([{ referrer_id: null, rewarded_at: null }]);

      // Another player's account and profile are still there.
      const survivor = await admin.auth.admin.getUserById(other.id);
      expect(survivor.data.user?.id).toBe(other.id);
      const profile = await admin.from("profiles").select("id").eq("id", other.id);
      expect(profile.data).toEqual([{ id: other.id }]);
    } finally {
      // The function does not touch Storage: the server removes the files after it.
      await admin.storage.from("profile-banners").remove([bannerPath]);
    }
  }, 60_000);

  it("deletes an account created by Google, which has no password and no e-mail identity", async () => {
    const account = createProviderAccount("google", { name: "Compte Google" });
    const before = sql<{ users: number; identities: number }>(
      `select (select count(*) from auth.users where id = '${account.id}')::int as users,
              (select count(*) from auth.identities where user_id = '${account.id}')::int as identities`,
    );
    expect(before).toEqual([{ users: 1, identities: 1 }]);

    const { error } = await deleteAccount(account.id);

    expect(error).toBeNull();
    const after = sql<{ users: number; identities: number }>(
      `select (select count(*) from auth.users where id = '${account.id}')::int as users,
              (select count(*) from auth.identities where user_id = '${account.id}')::int as identities`,
    );
    expect(after).toEqual([{ users: 0, identities: 0 }]);
  });
});

describe("delete_player_account, the last super administrateur", () => {
  async function superAdminPair(): Promise<[Player, Player]> {
    const first = await createPlayer({ display_name: uniqueName("Chef un") });
    const second = await createPlayer({ display_name: uniqueName("Chef deux") });
    await addTeamMember(first.id, "super_admin");
    await addTeamMember(second.id, "super_admin");
    return [first, second];
  }

  it("lets exactly one of the only two super administrateurs go when both delete at the same moment, three times", async () => {
    for (let round = 0; round < 3; round++) {
      const pair = await superAdminPair();

      await withOnlySuperAdmins(
        pair.map((member) => member.id),
        async () => {
          const results = await Promise.all(pair.map((member) => deleteAccount(member.id)));

          const failed = results.map((result, index) => ({ result, member: pair[index] }));
          const refused = failed.filter(({ result }) => result.error !== null);
          const passed = failed.filter(({ result }) => result.error === null);
          expect(passed).toHaveLength(1);
          expect(refused).toHaveLength(1);
          expect(refused[0].result.error?.message).toBe("last_super_admin");

          const kept = refused[0].member;
          const account = await admin.auth.admin.getUserById(kept.id);
          expect(account.data.user?.id).toBe(kept.id);
          const role = await admin.from("team_members").select("role").eq("user_id", kept.id);
          expect(role.data).toEqual([{ role: "super_admin" }]);
          const profile = await admin.from("profiles").select("id").eq("id", kept.id);
          expect(profile.data).toEqual([{ id: kept.id }]);
          const removed = await admin.auth.admin.getUserById(passed[0].member.id);
          expect(removed.data.user).toBeNull();
        },
      );
    }
  }, 90_000);
});
