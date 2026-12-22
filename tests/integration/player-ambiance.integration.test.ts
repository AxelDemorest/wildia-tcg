/**
 * Ambiance preference of a Compte joueur: a row created with the account, readable by its
 * holder only, writable by the holder on mute_by_default only. Runs against the local Supabase.
 */
import { afterAll, describe, expect, it } from "vitest";
import { admin, cleanup, createPlayer, visitor } from "./supabase";

afterAll(cleanup);

describe("player_ambiance", () => {
  it("starts unmuted for a new account, and the holder can read only their own row", async () => {
    const owner = await createPlayer();
    const other = await createPlayer();

    const own = await owner.client
      .from("player_ambiance")
      .select("mute_by_default")
      .eq("user_id", owner.id)
      .maybeSingle();
    expect(own.error).toBeNull();
    expect(own.data?.mute_by_default).toBe(false);

    const seenByOther = await other.client
      .from("player_ambiance")
      .select("user_id")
      .eq("user_id", owner.id);
    expect(seenByOther.error).toBeNull();
    expect(seenByOther.data).toEqual([]);

    const seenByVisitor = await visitor.from("player_ambiance").select("user_id");
    expect(seenByVisitor.error?.code).toBe("42501");
  });

  it("lets the holder mute by default, and refuses everyone else's write", async () => {
    const owner = await createPlayer();
    const other = await createPlayer();

    const muted = await owner.client
      .from("player_ambiance")
      .update({ mute_by_default: true })
      .eq("user_id", owner.id)
      .select("mute_by_default")
      .maybeSingle();
    expect(muted.error).toBeNull();
    expect(muted.data?.mute_by_default).toBe(true);

    const otherWrite = await other.client
      .from("player_ambiance")
      .update({ mute_by_default: true })
      .eq("user_id", owner.id);
    expect(otherWrite.error).toBeNull();
    const stillMuted = await admin
      .from("player_ambiance")
      .select("mute_by_default")
      .eq("user_id", owner.id)
      .maybeSingle();
    expect(stillMuted.data?.mute_by_default).toBe(true);

    const visitorWrite = await visitor
      .from("player_ambiance")
      .update({ mute_by_default: false })
      .eq("user_id", owner.id);
    expect(visitorWrite.error?.code).toBe("42501");
  });

  it("refuses a player's insert or delete of their row", async () => {
    const owner = await createPlayer();
    const extra = await createPlayer();

    const inserted = await owner.client.from("player_ambiance").insert({ user_id: extra.id });
    expect(inserted.error?.code).toBe("42501");

    const deleted = await owner.client.from("player_ambiance").delete().eq("user_id", owner.id);
    expect(deleted.error?.code).toBe("42501");

    const remaining = await admin
      .from("player_ambiance")
      .select("user_id")
      .eq("user_id", owner.id)
      .maybeSingle();
    expect(remaining.error).toBeNull();
    expect(remaining.data?.user_id).toBe(owner.id);
  });
});
