import { readFileSync } from "node:fs";
import { expect, test, type Page } from "./fixtures";
import {
  addTeamMember,
  admin,
  cardSlugOf,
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

async function openCardArt(page: Page, name: string) {
  await page.getByLabel("Rechercher une carte").fill(name);
  await page.getByRole("button", { name: "Rechercher" }).click();
  await page.getByRole("link", { name: `Ouvrir ${name}` }).click();
  await expect(
    page.locator("article header").getByRole("heading", { level: 2, name }),
  ).toBeVisible();
}

test("a super administrator opens the illustration focus page and saves a point", async ({
  page,
}) => {
  const staff = await createPlayer({ display_name: uniqueName("Chef E2E") });
  await addTeamMember(staff.id, "super_admin");
  const cardName = uniqueName("Lynx du test");
  const cardId = await createCatalogCard("common", cardName);
  const imagePath = `cards/test-${cardId}.webp`;
  const slug = await cardSlugOf(cardId);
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
    await expect(page.getByRole("heading", { level: 1, name: "Illustrations" })).toBeVisible();
    await expect(
      page.getByText(
        "Cherche une carte, puis recentre l’illustration, remplace la photo ou renomme la carte.",
      ),
    ).toBeVisible();
    await expect(page).toHaveTitle("Illustrations · Espace administration");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
    await expect(adminNav(page).getByRole("link", { name: "Illustrations" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByRole("search")).toBeVisible();
    await expect(page.getByRole("link", { name: `Ouvrir ${cardName}` })).toHaveCount(0);

    await openCardArt(page, cardName);

    // Requested before the save: on a production build this renders and caches the card page.
    const cardPath = `/fr/cards/${slug}`;
    expect((await page.request.get(cardPath)).status()).toBe(200);
    const cookiesPage = "/fr/legal/cookies";
    if (process.env.CI) {
      await page.request.get(cookiesPage);
      expect((await page.request.get(cookiesPage)).headers()["x-nextjs-cache"]).toBe("HIT");
    }

    const pick = page.getByRole("button", { name: `Choisir le point de focus de ${cardName}` });
    await pick.scrollIntoViewIfNeeded();
    await expect
      .poll(() => pick.locator("img").evaluate((img: HTMLImageElement) => img.naturalHeight))
      .toBeGreaterThan(0);
    await pick.click({ position: { x: 40, y: 30 } });
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Enregistré" })).toBeVisible();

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

    const position = `object-position:${Number(data.image_focus_x)}% ${Number(data.image_focus_y)}%`;
    await expect
      .poll(async () => (await (await page.request.get(cardPath)).text()).includes(position), {
        timeout: 20_000,
      })
      .toBe(true);
    if (process.env.CI) {
      // Only the card page is purged, not the whole site.
      expect((await page.request.get(cookiesPage)).headers()["x-nextjs-cache"]).toBe("HIT");
    }
  } finally {
    const current = await admin.from("cards").select("image_path").eq("id", cardId).maybeSingle();
    const paths = [imagePath, current.data?.image_path].filter(
      (path): path is string => typeof path === "string",
    );
    await admin.storage.from("card-art").remove([...new Set(paths)]);
  }
});

test("a super administrator replaces a card image and renames the card", async ({ page }) => {
  const staff = await createPlayer({ display_name: uniqueName("Chef E2E") });
  await addTeamMember(staff.id, "super_admin");
  const cardName = uniqueName("Loutre du test");
  const cardId = await createCatalogCard("common", cardName);
  const imagePath = `cards/test-${cardId}.webp`;
  const slug = await cardSlugOf(cardId);
  const uploaded = await admin.storage
    .from("card-art")
    .upload(imagePath, readFileSync("assets/brand/card-back.webp"), {
      contentType: "image/webp",
      upsert: true,
    });
  if (uploaded.error) throw uploaded.error;
  const updated = await admin.from("cards").update({ image_path: imagePath }).eq("id", cardId);
  if (updated.error) throw updated.error;
  const renamed = uniqueName("Loutre renommée");

  try {
    await signIn(page, staff);
    await page.goto("/fr/admin/cards");
    await expect(page.getByRole("heading", { level: 1, name: "Illustrations" })).toBeVisible({
      timeout: 20_000,
    });
    await openCardArt(page, cardName);

    // Requested before the changes: on a production build this renders and caches the page.
    const cardPath = `/en/cards/${slug}`;
    expect((await page.request.get(cardPath)).status()).toBe(200);

    await page.getByLabel("Nouvelle image").setInputFiles("assets/brand/card-back.webp");
    await page.getByRole("button", { name: "Remplacer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Image remplacée" })).toBeVisible({
      timeout: 20_000,
    });

    const afterImage = await admin.from("cards").select("image_path").eq("id", cardId).single();
    if (afterImage.error) throw afterImage.error;
    expect(afterImage.data.image_path).not.toBe(imagePath);
    expect(afterImage.data.image_path).toMatch(/\.webp$/);
    const newFileName = afterImage.data.image_path.split("/").pop() as string;
    await expect
      .poll(async () => (await (await page.request.get(cardPath)).text()).includes(newFileName), {
        timeout: 20_000,
      })
      .toBe(true);
    const oldFile = await admin.storage.from("card-art").download(imagePath);
    expect(oldFile.error).not.toBeNull();
    const newFile = await admin.storage.from("card-art").download(afterImage.data.image_path);
    expect(newFile.error).toBeNull();

    await page.getByLabel("Nom français").fill(renamed);
    await page.getByLabel("Nom anglais").fill(renamed);
    await page.getByRole("button", { name: "Renommer" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Nom enregistré" })).toBeVisible();
    await expect(
      page.locator("article header").getByRole("heading", { level: 2, name: renamed }),
    ).toBeVisible();

    await expect
      .poll(
        async () => {
          const html = await (await page.request.get(cardPath)).text();
          return /<h1[^>]*>([^<]*)<\/h1>/.exec(html)?.[1];
        },
        { timeout: 20_000 },
      )
      .toBe(renamed);

    const names = await admin
      .from("card_translations")
      .select("locale, name")
      .eq("card_id", cardId);
    if (names.error) throw names.error;
    expect(names.data).toEqual(
      expect.arrayContaining([
        { locale: "fr", name: renamed },
        { locale: "en", name: renamed },
      ]),
    );
  } finally {
    const current = await admin.from("cards").select("image_path").eq("id", cardId).maybeSingle();
    const paths = [imagePath, current.data?.image_path].filter(
      (path): path is string => typeof path === "string",
    );
    await admin.storage.from("card-art").remove([...new Set(paths)]);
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
  expect(body).not.toContain("Illustrations · Espace administration");
  expect(body).not.toContain("Cherche une carte");
});
