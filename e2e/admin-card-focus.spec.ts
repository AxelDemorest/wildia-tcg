import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";
import {
  addTeamMember,
  admin,
  cleanup,
  createCatalogCard,
  createPlayer,
  type Player,
  uniqueName,
} from "../tests/integration/supabase";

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

test("a super administrator opens the illustration focus page and saves a point", async ({
  page,
}) => {
  const staff = await createPlayer({ display_name: uniqueName("Chef E2E") });
  await addTeamMember(staff.id, "super_admin");
  const cardId = await createCatalogCard("common", "Lynx du test");
  const imagePath = `cards/test-${cardId}.webp`;
  const uploaded = await admin.storage
    .from("card-art")
    .upload(imagePath, readFileSync("assets/brand/card-back.webp"), {
      contentType: "image/webp",
      upsert: true,
    });
  if (uploaded.error) throw uploaded.error;
  const updated = await admin.from("cards").update({ image_path: imagePath }).eq("id", cardId);
  if (updated.error) throw updated.error;

  try {
    await signIn(page, staff);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/fr/admin");
    await expect(page.getByRole("heading", { level: 1, name: "Accueil" })).toBeVisible({
      timeout: 20_000,
    });
    const link = adminNav(page).getByRole("link", { name: "Illustrations" });
    await expect(link).toHaveAttribute("href", "/fr/admin/cards");

    await link.click();
    await expect(page).toHaveURL(/\/fr\/admin\/cards$/, { timeout: 20_000 });
    await expect(
      page.getByRole("heading", { level: 1, name: "Recentrer les illustrations" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Clique sur la photo à l’endroit de la tête de l’animal : l’aperçu de la carte suit.",
      ),
    ).toBeVisible();
    await expect(page).toHaveTitle("Recentrer les illustrations · Espace administration");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
    await expect(adminNav(page).getByRole("link", { name: "Illustrations" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    const pick = page.getByRole("button", { name: "Choisir le point de focus de Lynx du test" });
    await pick.scrollIntoViewIfNeeded();
    await expect
      .poll(() => pick.locator("img").evaluate((img: HTMLImageElement) => img.naturalHeight))
      .toBeGreaterThan(0);
    await pick.click({ position: { x: 40, y: 30 } });
    const item = page.getByRole("listitem").filter({ has: pick });
    await item.getByRole("button", { name: "Enregistrer" }).click();
    await expect(item.getByRole("status")).toHaveText("Enregistré");

    const { data, error } = await admin
      .from("cards")
      .select("image_focus_x, image_focus_y")
      .eq("id", cardId)
      .single();
    if (error) throw error;
    expect(Number(data.image_focus_x)).toBeGreaterThan(0);
    expect(Number(data.image_focus_x)).toBeLessThan(50);
    expect(Number(data.image_focus_y)).toBeGreaterThan(0);
    expect(Number(data.image_focus_y)).toBeLessThan(50);
  } finally {
    await admin.storage.from("card-art").remove([imagePath]);
  }
});

test("a moderator has no Illustrations entry and is sent to the admin home", async ({ page }) => {
  const moderator = await createPlayer({ display_name: uniqueName("Modo E2E") });
  await addTeamMember(moderator.id, "moderator");
  await signIn(page, moderator);

  await page.goto("/fr/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Accueil" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(adminNav(page).getByRole("link", { name: "Illustrations" })).toHaveCount(0);

  await page.goto("/fr/admin/cards");
  await expect(page).toHaveURL(/\/fr\/admin$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { level: 1, name: "Accueil" })).toBeVisible();

  const response = await page.request.get("/fr/admin/cards", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(new URL(response.headers()["location"], "http://localhost").pathname).toBe("/fr/admin");
  const body = await response.text();
  expect(body).not.toContain("Recentrer les illustrations · Espace administration");
  expect(body).not.toContain("tête de l’animal");
});
