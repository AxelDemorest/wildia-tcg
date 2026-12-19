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
    expect(xml).not.toContain("coming-soon");
  });
});
