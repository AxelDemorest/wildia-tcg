import { describe, expect, it, vi } from "vitest";
import {
  CONTEST_PAGE_SIZE,
  runListContestEntries,
  type ContestEntriesPayload,
} from "@/lib/admin/contest-entries";
import { CONTEST } from "@/lib/contest/config";
import type { StaffSession } from "@/lib/auth/staff-session";

const superAdmin: StaffSession = {
  id: "user-1",
  email: "boss@example.test",
  role: "super_admin",
};

const moderator: StaffSession = {
  id: "user-2",
  email: "mod@example.test",
  role: "moderator",
};

const page: ContestEntriesPayload = {
  total: 1,
  entries: [{ id: "entry-1", email: "nohan@example.fr", created_at: "2026-11-29T16:00:00.000Z" }],
};

describe("runListContestEntries", () => {
  it("refuses a moderator without reading", async () => {
    const fetchEntries = vi.fn();

    await expect(runListContestEntries(moderator, 1, { fetchEntries })).resolves.toEqual({
      kind: "forbidden",
    });
    expect(fetchEntries).not.toHaveBeenCalled();
  });

  it("returns the active contest's entries, newest page, for a super administrator", async () => {
    const fetchEntries = vi.fn(async () => page);

    await expect(runListContestEntries(superAdmin, 1, { fetchEntries })).resolves.toEqual({
      kind: "page",
      total: 1,
      page: 1,
      pageCount: 1,
      entries: [
        { id: "entry-1", email: "nohan@example.fr", createdAt: "2026-11-29T16:00:00.000Z" },
      ],
    });
    expect(fetchEntries).toHaveBeenCalledWith({
      contestKey: CONTEST.key,
      limit: CONTEST_PAGE_SIZE,
      offset: 0,
    });
  });

  it("sends a page past the end back to the last page", async () => {
    const fetchEntries = vi.fn(async () => page);

    await expect(runListContestEntries(superAdmin, 3, { fetchEntries })).resolves.toEqual({
      kind: "redirect",
      page: 1,
    });
  });

  it("reports a failed read", async () => {
    const fetchEntries = vi.fn(async () => {
      throw new Error("database");
    });

    await expect(runListContestEntries(superAdmin, 1, { fetchEntries })).resolves.toEqual({
      kind: "failed",
    });
  });
});
