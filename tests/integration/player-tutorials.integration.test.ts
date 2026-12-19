/**
 * Tutorial progress of a Compte joueur: a row created with the account, readable by its
 * holder only, writable by the server only. Runs against the local Supabase.
 */
import { afterAll, describe, expect, it } from "vitest";
import { admin, cleanup, createPlayer, visitor } from "./supabase";
import { tutorialIsPending } from "@/lib/tutorial/progress";

afterAll(cleanup);

describe("player_tutorials", () => {
  it("starts pending for a new account, and the holder can read only their own row", async () => {
    const owner = await createPlayer();
    const other = await createPlayer();

    // createPlayer marks the tutorial done so other journeys stay quiet: read the raw pending
    // shape on a fresh insert by putting completed_at back to null.
    const reset = await admin
      .from("player_tutorials")
      .update({ completed_at: null })
      .eq("user_id", owner.id);
    expect(reset.error).toBeNull();

    const own = await owner.client
      .from("player_tutorials")
      .select("completed_at")
      .eq("user_id", owner.id)
      .maybeSingle();
    expect(own.error).toBeNull();
    expect(tutorialIsPending(own.data)).toBe(true);

    const seenByOther = await other.client
      .from("player_tutorials")
      .select("user_id")
      .eq("user_id", owner.id);
    expect(seenByOther.error).toBeNull();
    expect(seenByOther.data).toEqual([]);

    const seenByVisitor = await visitor.from("player_tutorials").select("user_id");
    expect(seenByVisitor.error?.code).toBe("42501");
  });

  it("refuses a player's write of completed_at", async () => {
    const owner = await createPlayer();
    const written = await owner.client
      .from("player_tutorials")
      .update({ completed_at: new Date().toISOString() })
      .eq("user_id", owner.id);
    expect(written.error?.code).toBe("42501");
  });
});
