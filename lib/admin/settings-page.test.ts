import { describe, expect, it, vi } from "vitest";
import {
  runLoadSettings,
  SETTINGS_HISTORY_LIMIT,
  type SettingChangeRecord,
} from "@/lib/admin/settings-page";
import { DEFAULT_FARM_PALIERS } from "@/lib/economy/farm-paliers";
import type { StaffSession } from "@/lib/auth/staff-session";

const superAdmin: StaffSession = { id: "user-1", email: "boss@example.test", role: "super_admin" };

// A row as the history table holds it (snake_case, ISO dates), newest first.
const rows: SettingChangeRecord[] = [
  {
    id: 12,
    scope: "economy_config",
    target: "farm_global_multiplier",
    field: null,
    old_value: 2,
    new_value: 1.2,
    author_id: "user-2",
    changed_at: "2026-11-23T21:05:00+00:00",
    restored_from: 9,
  },
  {
    id: 11,
    scope: "economy_config",
    target: "booster_shop_slot_count",
    field: null,
    old_value: 8,
    new_value: 6,
    author_id: "user-1",
    changed_at: "2026-11-22T09:30:00+00:00",
    restored_from: null,
  },
];

// A booster définition as the page shows it, in the order the server reads them (sort_order).
const boosters = [
  {
    slug: "standard",
    costCoins: 150,
    slots: 5,
    shopWeight: 70,
    isActive: true,
    rarityWeights: { common: 70, uncommon: 20, rare: 8, epic: 2, legendary: 0, mythic: 0 },
    rarityMax: { common: null, uncommon: null, rare: null, epic: null, legendary: null, mythic: null },
  },
  {
    slug: "premium",
    costCoins: 500,
    slots: 5,
    shopWeight: 30,
    isActive: false,
    rarityWeights: { common: 0, uncommon: 40, rare: 40, epic: 15, legendary: 5, mythic: 0 },
    rarityMax: { common: null, uncommon: null, rare: 1, epic: null, legendary: null, mythic: null },
  },
];

// A history row of a booster, as the table holds it: the slug is the target.
const boosterRow: SettingChangeRecord = {
  id: 13,
  scope: "booster_definition",
  target: "premium",
  field: "cost_coins",
  old_value: 450,
  new_value: 500,
  author_id: "user-1",
  changed_at: "2026-11-25T08:00:00+00:00",
  restored_from: null,
};

function deps() {
  return {
    readBoosters: vi.fn(async () => boosters),
    readPaliers: vi.fn(async () => [...DEFAULT_FARM_PALIERS]),
    readValues: vi.fn(async () => ({ farm_global_multiplier: 1.2, booster_shop_slot_count: 6 })),
    readComingSoon: vi.fn(async () => true),
    readHistory: vi.fn(async () => rows),
    readAuthorNames: vi.fn(
      async () =>
        new Map<string, string | null>([
          ["user-1", "Chef E2E"],
          ["user-2", "Léa Martin"],
        ]),
    ),
  };
}

describe("runLoadSettings", () => {
  it("reads the 20 latest changes", async () => {
    const d = deps();

    await runLoadSettings(superAdmin, d);

    expect(SETTINGS_HISTORY_LIMIT).toBe(20);
    expect(d.readHistory).toHaveBeenCalledWith(20);
  });

  it("returns the values and the history rows in read order, ready to show", async () => {
    const result = await runLoadSettings(superAdmin, deps());

    expect(result).toEqual({
      kind: "loaded",
      values: { farm_global_multiplier: 1.2, booster_shop_slot_count: 6 },
      comingSoon: true,
      boosters,
      paliers: [...DEFAULT_FARM_PALIERS],
      history: [
        {
          id: 12,
          setting: "farm_global_multiplier",
          before: 2,
          after: 1.2,
          author: { kind: "member", name: "Léa Martin" },
          changedAt: "2026-11-23T21:05:00+00:00",
          isRestore: true,
        },
        {
          id: 11,
          setting: "booster_shop_slot_count",
          before: 8,
          after: 6,
          author: { kind: "member", name: "Chef E2E" },
          changedAt: "2026-11-22T09:30:00+00:00",
          isRestore: false,
        },
      ],
    });
  });

  it("returns the history rows of the boosters with their slug, field, Avant and Après", async () => {
    const d = deps();
    d.readHistory.mockResolvedValue([
      boosterRow,
      { ...boosterRow, id: 14, field: "is_active", old_value: true, new_value: false },
      rows[1],
    ]);

    const result = await runLoadSettings(superAdmin, d);

    expect(result.kind).toBe("loaded");
    if (result.kind !== "loaded") return;
    expect(result.history).toEqual([
      {
        id: 13,
        booster: { slug: "premium", field: "cost_coins" },
        before: 450,
        after: 500,
        author: { kind: "member", name: "Chef E2E" },
        changedAt: "2026-11-25T08:00:00+00:00",
        isRestore: false,
      },
      {
        id: 14,
        booster: { slug: "premium", field: "is_active" },
        before: true,
        after: false,
        author: { kind: "member", name: "Chef E2E" },
        changedAt: "2026-11-25T08:00:00+00:00",
        isRestore: false,
      },
      expect.objectContaining({ id: 11, setting: "booster_shop_slot_count" }),
    ]);
  });

  it("returns a row of coming-soon mode with its Avant and Après", async () => {
    const d = deps();
    d.readHistory.mockResolvedValue([
      {
        id: 20,
        scope: "site_settings",
        target: "coming_soon",
        field: null,
        old_value: true,
        new_value: false,
        author_id: "user-1",
        changed_at: "2026-12-18T10:00:00+00:00",
        restored_from: null,
      },
    ]);

    const result = await runLoadSettings(superAdmin, d);

    expect(result.kind === "loaded" && result.history).toEqual([
      {
        id: 20,
        site: "coming_soon",
        before: true,
        after: false,
        author: { kind: "member", name: "Chef E2E" },
        changedAt: "2026-12-18T10:00:00+00:00",
        isRestore: false,
      },
    ]);
  });

  it("returns a palier history row with its id, field, Avant and Après", async () => {
    const d = deps();
    d.readHistory.mockResolvedValue([
      {
        id: 30,
        scope: "farm_palier",
        target: "1",
        field: "threshold_coins_per_hour",
        old_value: 250,
        new_value: 260,
        author_id: "user-1",
        changed_at: "2026-12-22T10:00:00+00:00",
        restored_from: null,
      },
    ]);

    const result = await runLoadSettings(superAdmin, d);

    expect(result.kind === "loaded" && result.history).toEqual([
      {
        id: 30,
        palier: { id: 1, field: "threshold_coins_per_hour" },
        before: 250,
        after: 260,
        author: { kind: "member", name: "Chef E2E" },
        changedAt: "2026-12-22T10:00:00+00:00",
        isRestore: false,
      },
    ]);
  });

  it("leaves out a row of a réglage du site this page does not edit", async () => {
    const d = deps();
    d.readHistory.mockResolvedValue([
      { ...rows[1], id: 21, scope: "site_settings", target: "farm_global_multiplier" },
      rows[1],
    ]);

    const result = await runLoadSettings(superAdmin, d);

    expect(result.kind === "loaded" && result.history.map((change) => change.id)).toEqual([11]);
  });

  it("answers failed when coming-soon mode cannot be read", async () => {
    const d = deps();
    d.readComingSoon.mockRejectedValue(new Error("database down"));

    expect(await runLoadSettings(superAdmin, d)).toEqual({ kind: "failed" });
  });

  it("answers forbidden to a moderator, reading nothing", async () => {
    const d = deps();

    const result = await runLoadSettings({ ...superAdmin, role: "moderator" }, d);

    expect(result).toEqual({ kind: "forbidden" });
    expect(d.readValues).not.toHaveBeenCalled();
    expect(d.readComingSoon).not.toHaveBeenCalled();
    expect(d.readBoosters).not.toHaveBeenCalled();
    expect(d.readPaliers).not.toHaveBeenCalled();
    expect(d.readHistory).not.toHaveBeenCalled();
    expect(d.readAuthorNames).not.toHaveBeenCalled();
  });

  it("tells a deleted account from a member without a display name", async () => {
    const d = deps();
    d.readHistory.mockResolvedValue([
      { ...rows[0], id: 3, author_id: null },
      { ...rows[1], id: 2, author_id: "user-3" },
    ]);
    d.readAuthorNames.mockResolvedValue(new Map([["user-3", null]]));

    const result = await runLoadSettings(superAdmin, d);

    expect(result.kind).toBe("loaded");
    if (result.kind !== "loaded") return;
    expect(result.history.map((change) => change.author)).toEqual([
      { kind: "deleted" },
      { kind: "member", name: null },
    ]);
  });

  it("asks for the names of each author once, leaving out deleted accounts", async () => {
    const d = deps();
    d.readHistory.mockResolvedValue([
      { ...rows[0], id: 4, author_id: "user-1" },
      { ...rows[0], id: 3, author_id: "user-2" },
      { ...rows[1], id: 2, author_id: "user-1" },
      { ...rows[1], id: 1, author_id: null },
    ]);

    await runLoadSettings(superAdmin, d);

    expect(d.readAuthorNames).toHaveBeenCalledTimes(1);
    const [ids] = d.readAuthorNames.mock.calls[0] as unknown as [string[]];
    expect([...ids].sort()).toEqual(["user-1", "user-2"]);
  });

  it("does not ask for any name when the history is empty", async () => {
    const d = deps();
    d.readHistory.mockResolvedValue([]);

    const result = await runLoadSettings(superAdmin, d);

    expect(d.readAuthorNames).not.toHaveBeenCalled();
    expect(result).toMatchObject({ kind: "loaded", history: [] });
  });

  it("shows a member without a display name when the names map lacks the author", async () => {
    const d = deps();
    d.readAuthorNames.mockResolvedValue(new Map());

    const result = await runLoadSettings(superAdmin, d);

    expect(result.kind).toBe("loaded");
    if (result.kind !== "loaded") return;
    expect(result.history.map((change) => change.author)).toEqual([
      { kind: "member", name: null },
      { kind: "member", name: null },
    ]);
  });

  it.each(["readValues", "readBoosters", "readPaliers", "readAuthorNames"] as const)(
    "answers failed when %s rejects",
    async (name) => {
      const d = deps();
      d[name].mockRejectedValue(new Error("database down"));

      const result = await runLoadSettings(superAdmin, d);

      expect(result).toEqual({ kind: "failed" });
    },
  );
});
