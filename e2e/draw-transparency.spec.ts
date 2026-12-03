import { expect, test, type Page } from "./fixtures";
import {
  boosterBySlug,
  cleanup,
  createPlayer,
  economyConfigValue,
  setBoosterDefinition,
  type Player,
} from "../tests/integration/supabase";

// The draw transparency page (CYR-104), signed out: fixed prose plus a dynamic section read from
// the active définitions de booster, and the reminder on the boutique boosters page. The
// définitions are global to the database: each test puts back what it changed.
test.afterAll(cleanup);

// A cold `next dev` compiles the routes on first visit.
test.beforeEach(() => {
  test.setTimeout(120_000);
});

const PATH_FR = "/fr/legal/draw-transparency";

const frShare = (part: number, total: number) =>
  new Intl.NumberFormat("fr", { style: "percent", maximumFractionDigits: 1 }).format(
    total > 0 ? part / total : 0,
  );

const FR_RARITIES = ["Commune", "Peu commune", "Rare", "Épique", "Légendaire", "Mythique"];
const EN_RARITIES = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic"];

type BoosterSnapshot = Awaited<ReturnType<typeof boosterBySlug>>;

async function putBoosterBack(slug: string, values: BoosterSnapshot): Promise<void> {
  await setBoosterDefinition(slug, {
    costCoins: values.costCoins,
    slots: values.slots,
    shopWeight: values.shopWeight,
    isActive: values.isActive,
    rarityWeights: values.rarityWeights,
  });
}

/** The values of the validated mockup (Standard 150 coins, weight 70; Premium 500, weight 30). */
async function setSeededValues(): Promise<void> {
  await setBoosterDefinition("standard", {
    costCoins: 150,
    slots: 5,
    shopWeight: 70,
    isActive: true,
    rarityWeights: { common: 55, uncommon: 28, rare: 12, epic: 4, legendary: 1, mythic: 0 },
  });
  await setBoosterDefinition("premium", {
    costCoins: 500,
    slots: 5,
    shopWeight: 30,
    isActive: true,
    rarityWeights: { common: 35, uncommon: 30, rare: 20, epic: 10, legendary: 5, mythic: 0 },
  });
}

/** The block of a booster in the dynamic section, named by its h3. */
const boosterBlock = (page: Page, name: string) =>
  page.getByRole("main").getByRole("article", { name, exact: true });

/** Asserts "<rarity> <chance>" for each rarity in the block (whatever the markup between them). */
async function expectChances(
  block: ReturnType<typeof boosterBlock>,
  labels: string[],
  chances: string[],
) {
  for (const [index, label] of labels.entries()) {
    const escaped = chances[index].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    await expect(block).toContainText(new RegExp(`${label}[\\s:]*${escaped}`));
  }
}

async function signIn(page: Page, player: Player) {
  await page.goto("/fr/login");
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
}

test("signed out, the page shows the booster values of the database, fresh after each change", async ({
  page,
}) => {
  const standard0 = await boosterBySlug("standard");
  const premium0 = await boosterBySlug("premium");

  try {
    // Phase A: the seeded values.
    await setSeededValues();
    const response = await page.goto(PATH_FR);
    expect(response?.status()).toBe(200);
    await expect(boosterBlock(page, "Premium")).toContainText(/500\s+pièces/);
    await expect(boosterBlock(page, "Standard")).toContainText(
      new RegExp(`${frShare(70, 100).replace(/\s/g, "\\s")}\\s+des\\s+emplacements`),
    );

    // Phase B: other values; a reload (no cache) shows them.
    await setBoosterDefinition("standard", {
      slots: 6,
      shopWeight: 2,
      rarityWeights: { common: 55, uncommon: 28, rare: 20, epic: 4, legendary: 1, mythic: 0 },
    });
    await setBoosterDefinition("premium", { costCoins: 450, shopWeight: 1 });
    await page.reload();

    await expect(page).toHaveTitle(/Transparence des tirages/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Transparence des tirages");

    const main = page.getByRole("main");
    const h2s = main.getByRole("heading", { level: 2 });
    const count = await h2s.count();
    expect(count).toBeGreaterThanOrEqual(2);
    const standard = boosterBlock(page, "Standard");
    const premium = boosterBlock(page, "Premium");
    await expect(standard).toBeVisible();

    // The fixed prose comes first, then the dynamic section's heading, then Standard, then Premium.
    const ys: number[] = [];
    for (let index = 0; index < count; index += 1) {
      ys.push((await h2s.nth(index).boundingBox())!.y);
    }
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
    const standardY = (await standard.boundingBox())!.y;
    const premiumY = (await premium.boundingBox())!.y;
    expect(ys[count - 1]).toBeLessThan(standardY);
    expect(standardY).toBeLessThan(premiumY);
    // The dynamic heading is the last h2: the boosters sit under it, no h2 follows them.
    expect(ys[count - 2]).toBeLessThan(ys[count - 1]);

    await expect(standard).toContainText(/6\s+cartes/);
    await expectChances(
      standard,
      FR_RARITIES,
      [55, 28, 20, 4, 1, 0].map((chance) => frShare(chance, 108)),
    );
    await expect(standard).toContainText(frShare(2, 3));

    await expect(premium).toContainText(/450\s+pièces/);
    await expect(premium).toContainText(/5\s+cartes/);
    await expectChances(
      premium,
      FR_RARITIES,
      [35, 30, 20, 10, 5, 0].map((chance) => frShare(chance, 100)),
    );
    await expect(premium).toContainText(frShare(1, 3));

    // The number of emplacements per offer, as the settings hold it.
    const slotCount = await economyConfigValue("booster_shop_slot_count");
    await expect(
      main.getByText(
        new RegExp(`(\\b${slotCount}\\b[^.]*emplacement|emplacement[^.]*\\b${slotCount}\\b)`),
      ),
    ).toBeVisible();
  } finally {
    await putBoosterBack("standard", standard0);
    await putBoosterBack("premium", premium0);
  }
});

test("a booster that is switched off is not listed and the other has all the emplacements", async ({
  page,
}) => {
  const standard0 = await boosterBySlug("standard");
  const premium0 = await boosterBySlug("premium");

  try {
    await setSeededValues();
    await setBoosterDefinition("standard", { isActive: false });
    await page.goto(PATH_FR);

    await expect(boosterBlock(page, "Premium")).toBeVisible();
    await expect(boosterBlock(page, "Premium")).toContainText(
      new RegExp(`${frShare(1, 1).replace(/\s/g, "\\s")}\\s+des\\s+emplacements`),
    );
    await expect(boosterBlock(page, "Standard")).toHaveCount(0);

    await setBoosterDefinition("standard", { isActive: true });
    await page.reload();
    await expect(boosterBlock(page, "Standard")).toBeVisible();
  } finally {
    await putBoosterBack("standard", standard0);
    await putBoosterBack("premium", premium0);
  }
});

test("the English page has the binding note above the body and the values in English format", async ({
  page,
}) => {
  const standard0 = await boosterBySlug("standard");
  const premium0 = await boosterBySlug("premium");

  try {
    await setSeededValues();
    const response = await page.goto("/en/legal/draw-transparency");
    expect(response?.status()).toBe(200);

    const note = page.getByRole("note");
    await expect(note).toBeVisible();
    await expect(note).toContainText("French version is legally binding");
    const noteBox = await note.boundingBox();
    const h2Box = await page
      .getByRole("main")
      .getByRole("heading", { level: 2 })
      .first()
      .boundingBox();
    expect(noteBox && h2Box).toBeTruthy();
    expect(h2Box!.y).toBeGreaterThanOrEqual(noteBox!.y + noteBox!.height);

    const standard = boosterBlock(page, "Standard");
    await expect(standard).toContainText("150 coins");
    await expect(standard).toContainText("5 cards");
    await expectChances(standard, EN_RARITIES.slice(0, 1), ["55%"]);
    await expect(standard).toContainText(/70%\s+of\s+the\s+slots/);
  } finally {
    await putBoosterBack("standard", standard0);
    await putBoosterBack("premium", premium0);
  }
});

test("a signed-in player sees the reminder on the boosters page, with a link to the page", async ({
  page,
}) => {
  const player = await createPlayer();
  await signIn(page, player);
  await page.goto("/fr/boosters");

  const main = page.getByRole("main");
  const link = main.getByRole("link", { name: "Transparence des tirages" });
  await expect(link).toBeVisible({ timeout: 20_000 });
  await expect(link).toHaveAttribute("href", PATH_FR);
  await expect(main).toContainText(/valeur monétaire/i);
  await expect(main).toContainText(/retrait/i);
  await expect(main).toContainText(/aléatoire/i);
  await expect(main).toContainText(/définitif/i);
});
