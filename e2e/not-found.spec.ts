import { randomUUID } from "node:crypto";
import { expect, test } from "./fixtures";

// The brand's 404 page (NotFound.heading), not Next's default one.
const headings = { fr: "Cette page s’est fait la malle.", en: "This page wandered off." };
// The translated title comes from generateMetadata of the nested not-found.
const titles = { fr: "Page introuvable · Wildia TCG", en: "Page not found · Wildia TCG" };

for (const locale of ["fr", "en"] as const) {
  test(`an invented address in ${locale} shows the 404 page`, async ({ page }) => {
    const response = await page.goto(`/${locale}/${randomUUID()}`);

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: headings[locale] })).toBeVisible();
    await expect(page.getByText("This page could not be found.")).toHaveCount(0);
    await expect(page).toHaveTitle(titles[locale]);
  });

  test(`an unknown legal page in ${locale} shows the 404 page with its translated title`, async ({
    page,
  }) => {
    const response = await page.goto(`/${locale}/legal/${randomUUID()}`);

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: headings[locale] })).toBeVisible();
    await expect(page).toHaveTitle(titles[locale]);
  });
}
