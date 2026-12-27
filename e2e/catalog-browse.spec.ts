import { expect, test, type Page } from "./fixtures";
import type { CardRarity } from "../lib/cards/types";
import fr from "../messages/fr.json";

// The catalogue is served from cache (CYR-144): the browser reads `?rarity=` and filters the grid.
// In CI the page was built before this journey, and may have been rebuilt after an admin journey
// with cards since deleted: so it reads each shown card's rarity on the card itself (`data-rarity`),
// not in the database, and relies on the seed for at least one card of each rarity.

/** The rarity of each card in the grid, read on the card face behind its link to `/fr/cards/<slug>`. */
async function shownRarities(page: Page): Promise<string[]> {
  return page
    .locator('a[href^="/fr/cards/"] [data-rarity]')
    .evaluateAll((faces) => faces.map((face) => face.getAttribute("data-rarity") ?? ""));
}

/** The filter row of a rarity: its label, then its count. */
function filterRow(page: Page, rarity: CardRarity) {
  return page.getByRole("button", { name: new RegExp(`^${fr.Catalog.rarity[rarity]}\\s*\\d+$`) });
}

async function expectOnlyRarity(page: Page, rarity: CardRarity) {
  await expect(page.locator('a[href^="/fr/cards/"]').first()).toBeVisible({ timeout: 20_000 });
  const rarities = await shownRarities(page);
  expect(rarities.length).toBeGreaterThan(0);
  expect(new Set(rarities)).toEqual(new Set([rarity]));

  const row = filterRow(page, rarity);
  await expect(row).toHaveAttribute("aria-pressed", "true");
  // Under one page of cards, the count of the filter is the number of cards shown.
  if (rarities.length < 24) await expect(row).toHaveText(new RegExp(`${rarities.length}$`));
}

test("a link to one rarity of the catalogue shows only that rarity, and the filter changes it", async ({
  page,
}) => {
  // `next dev` compiles the page on its first request, which can take over a minute.
  test.setTimeout(150_000);
  await page.goto("/fr/cards?rarity=common");
  await expectOnlyRarity(page, "common");

  await filterRow(page, "rare").click();
  await expect(page).toHaveURL(/\/fr\/cards\?rarity=rare$/);
  await expectOnlyRarity(page, "rare");

  await filterRow(page, "rare").click();
  await expect(page).toHaveURL(/\/fr\/cards$/);
  await expect(filterRow(page, "rare")).toHaveAttribute("aria-pressed", "false");
  expect(new Set(await shownRarities(page)).size).toBeGreaterThan(1);
});
