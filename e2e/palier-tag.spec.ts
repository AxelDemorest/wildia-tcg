import { expect, test, type Page } from "./fixtures";
import {
  addTeamMember,
  admin,
  cleanup,
  createCard,
  createPlayer,
  grantCard,
  uniqueName,
  type Player,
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

async function playerHoldingNaturaliste(name: string): Promise<Player & { cardId: string }> {
  const player = await createPlayer({ display_name: name });
  const cardId = await createCard("common", 252 / 3600);
  await grantCard(player.id, cardId);
  return { ...player, cardId };
}

test("a player chooses a palier tag, sees it on the hub, and a visitor sees it on the binder title", async ({
  page,
}) => {
  const name = uniqueName("Tag E2E");
  const player = await playerHoldingNaturaliste(name);
  await signIn(page, player);

  await page.goto(`/fr/players/${player.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByRole("banner").getByText("Naturaliste")).toHaveCount(0);

  await page.goto(`/fr/players/${player.id}/settings`);
  await expect(page.getByText("Vous n’avez pas encore de palier.")).toHaveCount(0);
  await page.getByRole("radio", { name: "Naturaliste" }).check();
  await page.getByRole("button", { name: "Enregistrer le tag" }).click();
  await expect(page.getByText("Tag enregistré.")).toBeVisible({ timeout: 20_000 });

  await page.goto(`/fr/players/${player.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Naturaliste");

  await page.goto("/fr");
  await page.getByRole("banner").getByRole("button", { name }).click();
  await page.getByRole("menuitem", { name: "Déconnexion" }).click();
  await expect(page).toHaveURL(/\/fr\/login/, { timeout: 20_000 });

  await page.goto(`/fr/players/${player.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Naturaliste");
  await page.goto(`/fr/players/${player.id}/collection`);
  await expect(page.getByRole("heading", { level: 2, name: /Classeur de/ })).toContainText(
    "Naturaliste",
  );
  await page.goto(`/en/players/${player.id}/collection`);
  await expect(page.getByRole("heading", { level: 2, name: /binder/ })).toHaveText(
    `${name}'s binder · Naturalist`,
  );
});

test("a player without a palier sees that settings have no tag choice yet", async ({ page }) => {
  const player = await createPlayer({ display_name: uniqueName("Sans palier") });
  await signIn(page, player);
  await page.goto(`/fr/players/${player.id}/settings`);
  await expect(page.getByText("Vous n’avez pas encore de palier.")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Naturaliste" })).toHaveCount(0);
});

test("the salon shows the tag a message was sent with, and keeps it when the author's palier changes later", async ({
  page,
}) => {
  const name = uniqueName("Salon tag");
  const player = await playerHoldingNaturaliste(name);
  await admin.rpc("set_player_palier_tag", { p_user_id: player.id, p_palier_id: 1 });
  await signIn(page, player);

  const first = uniqueName("msg");
  await page.goto("/fr");
  await page.getByPlaceholder("Écrire un message…").fill(first);
  await page.getByRole("button", { name: "Envoyer" }).click();
  const log = page.getByRole("log");
  const entryOf = (body: string) => log.getByRole("listitem").filter({ hasText: body });
  await expect(entryOf(first)).toBeVisible({ timeout: 20_000 });
  await expect(entryOf(first).getByText("Naturaliste")).toBeVisible();

  // The tag is stored with the entry: losing the palier, then the public profile, changes nothing.
  await admin.from("user_cards").delete().eq("user_id", player.id);
  await admin.from("profiles").update({ is_public: false }).eq("id", player.id);
  await page.reload();
  await expect(entryOf(first)).toBeVisible({ timeout: 20_000 });
  await expect(entryOf(first).getByText("Naturaliste")).toBeVisible();

  // A message sent afterwards is stored without a tag.
  const second = uniqueName("apres");
  await page.getByPlaceholder("Écrire un message…").fill(second);
  await page.getByRole("button", { name: "Envoyer" }).click();
  await expect(entryOf(second)).toBeVisible({ timeout: 20_000 });
  await expect(entryOf(second).getByText("Naturaliste")).toHaveCount(0);
  await expect(entryOf(first).getByText("Naturaliste")).toBeVisible();
});

test("the salon hides a super administrator author's tag", async ({ page }) => {
  const name = uniqueName("Chef tag");
  const staff = await playerHoldingNaturaliste(name);
  await addTeamMember(staff.id, "super_admin");
  await admin.rpc("set_player_palier_tag", { p_user_id: staff.id, p_palier_id: 1 });
  await signIn(page, staff);

  const body = uniqueName("staff");
  await page.goto("/fr");
  await page.getByPlaceholder("Écrire un message…").fill(body);
  await page.getByRole("button", { name: "Envoyer" }).click();
  const entry = page.getByRole("log").getByRole("listitem").filter({ hasText: body });
  await expect(entry).toBeVisible({ timeout: 20_000 });
  await expect(entry.getByText("Naturaliste")).toHaveCount(0);
});
