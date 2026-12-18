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
