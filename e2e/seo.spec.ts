import { expect, test } from "./fixtures";

test.describe("public SEO tags", () => {
  test("the French home page names Wildia TCG in the title and the description", async ({
    page,
  }) => {
    await page.goto("/fr");

    await expect(page).toHaveTitle("Wildia TCG — Jeu de cartes d'animaux en ligne");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /Wildia TCG/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/fr$/,
    );
  });

  test("robots.txt and the sitemap are served without a language prefix", async ({ page }) => {
    const robots = await page.request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain("Sitemap:");
    expect(await robots.text()).not.toContain("coming-soon");

    const sitemap = await page.request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    const xml = await sitemap.text();
    expect(xml).toContain("/fr/cards");
    expect(xml).toContain("/fr/cards/");
    expect(xml).toContain("/fr/legal/cookies");
    expect(xml).toContain("/en/legal/cookies");
    expect(xml).not.toContain("coming-soon");
  });
});

test.describe("sitemap caching", () => {
  test.skip(!process.env.CI, "needs a production build: the dev server never caches");

  test("the sitemap is served from the cache, not rebuilt on every request", async ({
    request,
  }) => {
    await request.get("/sitemap.xml");
    const second = await request.get("/sitemap.xml");

    expect(second.status()).toBe(200);
    expect(["HIT", "STALE"]).toContain(second.headers()["x-nextjs-cache"]);
  });
});
