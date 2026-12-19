import { describe, expect, it, vi } from "vitest";
import { profileHubView, resolveProfileHubView } from "@/lib/profiles/hub-access";

// The contract under test:
//   // lib/profiles/hub-access.ts
//   profileHubView({ viewerId, profileId, row }): "profile" | "private" | "not_found"
//   row: { id: string; is_public: boolean; is_super_admin: boolean } | null, read without RLS
//   (service role): null when
//   no such account.
//   resolveProfileHubView({ viewerId, profileId, readRow: () => Promise<row | null> }): Promise<ProfileHubView>
//   calls readRow and applies profileHubView; a readRow that rejects answers "not_found" (404, as
//   before the private page), never throws.
//   "private" is the page "Ce profil est privé", which exposes no profile data.

const profileId = "11111111-1111-4111-8111-111111111111";
const otherId = "22222222-2222-4222-8222-222222222222";

describe("profileHubView", () => {
  it("shows a public profile to a visitor", () => {
    const row = { id: profileId, is_public: true, is_super_admin: false };

    expect(profileHubView({ viewerId: null, profileId, row })).toBe("profile");
  });

  it("shows the private page to a visitor for a profile that became private", () => {
    const row = { id: profileId, is_public: false, is_super_admin: false };

    expect(profileHubView({ viewerId: null, profileId, row })).toBe("private");
  });

  it("shows the private page to another player for a private profile", () => {
    const row = { id: profileId, is_public: false, is_super_admin: false };

    expect(profileHubView({ viewerId: otherId, profileId, row })).toBe("private");
  });

  it("hides a super administrateur profile from other players", () => {
    const row = { id: profileId, is_public: true, is_super_admin: true };

    expect(profileHubView({ viewerId: otherId, profileId, row })).toBe("not_found");
    expect(profileHubView({ viewerId: null, profileId, row })).toBe("not_found");
  });

  it("hides a super administrateur profile from a membre équipe too", () => {
    const row = { id: profileId, is_public: true, is_super_admin: true };

    expect(profileHubView({ viewerId: otherId, profileId, row })).toBe("not_found");
  });

  it("shows the owner their own super administrateur profile", () => {
    const row = { id: profileId, is_public: false, is_super_admin: true };

    expect(profileHubView({ viewerId: profileId, profileId, row })).toBe("profile");
  });

  it("answers not_found for an identifier that does not exist, for a visitor and a player", () => {
    expect(profileHubView({ viewerId: null, profileId, row: null })).toBe("not_found");
    expect(profileHubView({ viewerId: otherId, profileId, row: null })).toBe("not_found");
  });

  it("shows the owner their own private profile as before", () => {
    const row = { id: profileId, is_public: false, is_super_admin: false };

    expect(profileHubView({ viewerId: profileId, profileId, row })).toBe("profile");
  });
});

describe("resolveProfileHubView", () => {
  it("applies profileHubView to the row read", async () => {
    const readRow = vi.fn(async () => ({
      id: profileId,
      is_public: false,
      is_super_admin: false,
    }));

    expect(await resolveProfileHubView({ viewerId: otherId, profileId, readRow })).toBe("private");
    expect(readRow).toHaveBeenCalledTimes(1);
  });

  it("answers not_found when there is no such account", async () => {
    expect(
      await resolveProfileHubView({ viewerId: null, profileId, readRow: async () => null }),
    ).toBe("not_found");
  });

  it("answers not_found, without throwing, when reading the access row fails", async () => {
    const readRow = vi.fn(async () => {
      throw new Error("db down");
    });

    expect(await resolveProfileHubView({ viewerId: otherId, profileId, readRow })).toBe(
      "not_found",
    );
  });

  it("shows the owner their own profile", async () => {
    const readRow = async () => ({
      id: profileId,
      is_public: false,
      is_super_admin: false,
    });

    expect(await resolveProfileHubView({ viewerId: profileId, profileId, readRow })).toBe(
      "profile",
    );
  });
});
