import { randomUUID } from "node:crypto";
import { CONTEST } from "../lib/contest/config";
import {
  addTeamMember,
  admin,
  cleanup,
  createPlayer,
  type Player,
  uniqueName,
} from "../tests/integration/supabase";
import { expect, test, type Page } from "./fixtures";

test.afterAll(cleanup);

test.beforeEach(() => {
  test.setTimeout(120_000);
});

async function signIn(page: Page, player: Player) {
  await page.goto("/fr/login");
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
}

const adminNav = (page: Page) => page.getByRole("navigation", { name: "Espace administration" });

test("a super administrator sees the launch contest entries", async ({ page }) => {
  const member = await createPlayer({ display_name: uniqueName("Chef Concours") });
  await addTeamMember(member.id, "super_admin");
  const email = `listed-${randomUUID()}@example.test`;
  const inserted = await admin.from("contest_entries").insert({
    contest_key: CONTEST.key,
    email,
  });
  expect(inserted.error).toBeNull();

  try {
    await signIn(page, member);
    await page.goto("/fr/admin");
    const link = adminNav(page).getByRole("link", { name: "Concours d'ouverture" });
    await expect(link).toHaveAttribute("href", "/fr/admin/contest", { timeout: 20_000 });
    await link.click();

    await expect(page).toHaveURL(/\/fr\/admin\/contest$/, { timeout: 20_000 });
    await expect(
      page.getByRole("heading", { level: 1, name: "Concours d'ouverture" }),
    ).toBeVisible();
    await expect(page.getByRole("table")).toContainText(email);
    await expect(page).toHaveTitle("Concours d'ouverture · Espace administration");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
    await expect(
      adminNav(page).getByRole("link", { name: "Concours d'ouverture" }),
    ).toHaveAttribute("aria-current", "page");
  } finally {
    await admin.from("contest_entries").delete().eq("email", email);
  }
});

test("a moderator has no contest entry and is sent to the admin home", async ({ page }) => {
  const member = await createPlayer({ display_name: uniqueName("Modo Concours") });
  await addTeamMember(member.id, "moderator");
  await signIn(page, member);

  await page.goto("/fr/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Accueil" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(adminNav(page).getByRole("link", { name: "Concours d'ouverture" })).toHaveCount(0);

  await page.goto("/fr/admin/contest");
  await expect(page).toHaveURL(/\/fr\/admin$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { level: 1, name: "Accueil" })).toBeVisible();

  const response = await page.request.get("/fr/admin/contest", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(new URL(response.headers()["location"], "http://localhost").pathname).toBe("/fr/admin");
  const body = await response.text();
  expect(body).not.toContain("Concours d'ouverture · Espace administration");
});
