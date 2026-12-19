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

test("a player swaps two cards of their showcase in their settings and the swap is saved", async ({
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

  await page.goto(`/fr/players/${player.id}/settings`);
  await page.getByLabel("Emplacement 1", { exact: true }).selectOption({ label: nameB });
  await page.getByLabel("Emplacement 2", { exact: true }).selectOption({ label: nameA });
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(page.getByText("Profil enregistré.")).toBeVisible();
  expect((await showcaseSlotsOf(player.id)).map((row) => row.card_id)).toEqual([
    cardB,
    cardA,
    null,
    null,
    null,
    null,
  ]);
});

test("after a save the showcase selects show the saved cards without a reload", async ({
  page,
}) => {
  const cardA = await createCatalogCard("common", uniqueName("Carte A"));
  const cardB = await createCatalogCard("common", uniqueName("Carte B"));
  const player = await createPlayer();
  await grantCard(player.id, cardA);
  await grantCard(player.id, cardB);
  await signIn(page, player);

  await page.goto(`/fr/players/${player.id}/settings`);
  await page.getByLabel("Emplacement 1", { exact: true }).selectOption(cardA);
  await page.getByLabel("Emplacement 2", { exact: true }).selectOption(cardB);
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(page.getByText("Profil enregistré.")).toBeVisible();
  await expect(page.getByLabel("Emplacement 1", { exact: true })).toHaveValue(cardA);
  await expect(page.getByLabel("Emplacement 2", { exact: true })).toHaveValue(cardB);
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
  await page.getByLabel("Emplacement 1", { exact: true }).selectOption(cardA);
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(page.locator("form p[role='alert']")).toHaveText(
    "Ce pseudo est déjà pris : choisissez-en un autre.",
  );
  await expect(page.getByLabel("Pseudo affiché")).toHaveValue(takenName);
  await expect(page.getByLabel("Emplacement 1", { exact: true })).toHaveValue(cardA);
  expect(await showcaseSlotsOf(player.id)).toEqual([]);
});
