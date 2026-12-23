import { expect, test, type Page } from "./fixtures";
import {
  admin,
  cleanup,
  createCatalogCard,
  createPlayer,
  grantCard,
  showcaseSlotsOf,
  uniqueName,
  type Player,
} from "../tests/integration/supabase";

test.afterAll(cleanup);

async function signIn(page: Page, player: Player) {
  await page.goto("/fr/login");
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
}

async function openShowcaseEditor(page: Page) {
  await page.getByRole("button", { name: "Modifier la vitrine" }).click();
  await expect(page.getByRole("heading", { name: "Modifier la vitrine" })).toBeVisible();
}

test("a player swaps two cards of their showcase from the editor and the swap is saved", async ({
  page,
}) => {
  const nameA = uniqueName("Carte A");
  const nameB = uniqueName("Carte B");
  const cardA = await createCatalogCard("common", nameA);
  const cardB = await createCatalogCard("common", nameB);
  const player = await createPlayer();
  await grantCard(player.id, cardA);
  await grantCard(player.id, cardB);
  for (const [slot, card_id] of [
    [1, cardA],
    [2, cardB],
  ] as const) {
    const { error } = await admin
      .from("profile_showcase_slots")
      .upsert({ profile_id: player.id, slot, card_id });
    if (error) throw error;
  }
  await signIn(page, player);

  await page.goto(`/fr/players/${player.id}/showcase`);
  await openShowcaseEditor(page);
  await page.getByRole("button", { name: "Emplacement 1" }).click();
  await page.getByRole("button", { name: `Placer ${nameB} dans cet emplacement` }).click();

  await expect(page.getByRole("heading", { name: "Modifier la vitrine" })).toBeVisible();
  expect((await showcaseSlotsOf(player.id)).map((row) => row.card_id)).toEqual([
    cardB,
    cardA,
    null,
    null,
    null,
    null,
  ]);
});

test("after a pick the showcase editor shows the saved card without a reload", async ({ page }) => {
  const nameA = uniqueName("Carte A");
  const cardA = await createCatalogCard("common", nameA);
  const player = await createPlayer();
  await grantCard(player.id, cardA);
  await signIn(page, player);

  await page.goto(`/fr/players/${player.id}/showcase`);
  await openShowcaseEditor(page);
  await page.getByRole("button", { name: "Emplacement 1" }).click();
  await page.getByRole("button", { name: `Placer ${nameA} dans cet emplacement` }).click();

  await expect(page.getByRole("button", { name: "Emplacement 1" })).toContainText(nameA);
  expect((await showcaseSlotsOf(player.id)).find((row) => row.slot === 1)?.card_id).toBe(cardA);
});

test("after a refused save the form keeps what the player entered and the showcase stays empty", async ({
  page,
}) => {
  const takenName = uniqueName("Pris E2E");
  await createPlayer({ display_name: takenName });
  const cardA = await createCatalogCard("common", uniqueName("Carte A"));
  const player = await createPlayer();
  await grantCard(player.id, cardA);
  await signIn(page, player);

  await page.goto(`/fr/players/${player.id}/settings`);
  await page.getByLabel("Pseudo affiché").fill(takenName);
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(page.locator("form p[role='alert']")).toHaveText(
    "Ce pseudo est déjà pris : choisissez-en un autre.",
  );
  await expect(page.getByLabel("Pseudo affiché")).toHaveValue(takenName);
  expect(await showcaseSlotsOf(player.id)).toEqual([]);
});
