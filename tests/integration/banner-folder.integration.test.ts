/**
 * The removal of a player's banner files from Storage (CYR-105), against the real bucket.
 * Runs against the local Supabase: npm run test:integration (see docs/testing.md).
 */
import { afterAll, describe, expect, it } from "vitest";
import { removeBannerFolder } from "@/lib/profiles/banner-folder";
import { admin, cleanup, createPlayer, type Player } from "./supabase";

afterAll(cleanup);

const BUCKET = "profile-banners";
// Smallest valid PNG (1×1 transparent pixel).
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

async function upload(player: Player, name: string) {
  const { error } = await player.client.storage
    .from(BUCKET)
    .upload(`${player.id}/${name}`, png, { contentType: "image/png", upsert: true });
  if (error) throw error;
}

async function exists(path: string): Promise<boolean> {
  const { data } = await admin.storage.from(BUCKET).download(path);
  return data !== null;
}

describe("removeBannerFolder", () => {
  it("removes every file of the player's folder and keeps another player's banner", async () => {
    const player = await createPlayer();
    const other = await createPlayer();
    for (const name of ["banner.png", "banner.webp", "other.png"]) await upload(player, name);
    await upload(other, "banner.png");

    try {
      await removeBannerFolder(player.id, admin.storage.from(BUCKET));

      for (const name of ["banner.png", "banner.webp", "other.png"]) {
        expect(await exists(`${player.id}/${name}`), name).toBe(false);
      }
      expect(await exists(`${other.id}/banner.png`)).toBe(true);
    } finally {
      await admin.storage
        .from(BUCKET)
        .remove([
          `${player.id}/banner.png`,
          `${player.id}/banner.webp`,
          `${player.id}/other.png`,
          `${other.id}/banner.png`,
        ]);
    }
  });
});
