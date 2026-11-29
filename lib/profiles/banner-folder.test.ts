import { describe, expect, it, vi } from "vitest";
import { removeBannerFolder } from "@/lib/profiles/banner-folder";

const USER_ID = "11111111-1111-4111-8111-111111111111";

describe("removeBannerFolder", () => {
  it("removes every file of a folder that takes two pages to list, 100 then 1", async () => {
    const names = Array.from({ length: 101 }, (_, index) => `banner-${index}.png`);
    // Pages come in call order, whether the code advances by offset or removes as it goes.
    const pages = [names.slice(0, 100), names.slice(100)];
    const listed: string[] = [];
    const removed: string[] = [];
    const bucket = {
      list: async (path: string) => {
        listed.push(path);
        return { data: (pages.shift() ?? []).map((name) => ({ name })), error: null };
      },
      remove: async (paths: string[]) => {
        removed.push(...paths);
        return { data: null, error: null };
      },
    };

    await removeBannerFolder(USER_ID, bucket);

    expect(new Set(listed)).toEqual(new Set([USER_ID]));
    expect(removed.toSorted()).toEqual(names.map((name) => `${USER_ID}/${name}`).toSorted());
  });

  it("throws the storage message when listing fails, removing nothing", async () => {
    const remove = vi.fn(async () => ({ error: null }));
    const bucket = {
      list: async () => ({ data: null, error: { message: "list down" } }),
      remove,
    };

    await expect(removeBannerFolder(USER_ID, bucket)).rejects.toThrow("list down");
    expect(remove).not.toHaveBeenCalled();
  });

  it("throws the storage message when removing fails", async () => {
    const bucket = {
      list: async () => ({ data: [{ name: "a.png" }], error: null }),
      remove: async () => ({ error: { message: "remove down" } }),
    };

    await expect(removeBannerFolder(USER_ID, bucket)).rejects.toThrow("remove down");
  });

  it("stops without removing when the listing returns no data", async () => {
    const remove = vi.fn(async () => ({ error: null }));
    const bucket = { list: async () => ({ data: null, error: null }), remove };

    await expect(removeBannerFolder(USER_ID, bucket)).resolves.toBeUndefined();
    expect(remove).not.toHaveBeenCalled();
  });
});
