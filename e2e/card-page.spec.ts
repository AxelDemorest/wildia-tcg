import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "./fixtures";
import {
  admin,
  cleanup,
  createCatalogCard,
  cardSlugOf,
  createPlayer,
  grantCard,
  uniqueName,
  type Player,
} from "../tests/integration/supabase";
import fr from "../messages/fr.json";

test.afterAll(cleanup);

async function signIn(page: Page, player: Player) {
  await page.goto("/fr/login");
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
}

async function createObtainableCard(): Promise<{ id: string; slug: string }> {
  const id = await createCatalogCard("common", uniqueName("Carte page"));
  return { id, slug: await cardSlugOf(id) };
}

test("a player owning the card sees an empty zone while the quantity loads, then the owned badge, and the server HTML holds neither the quantity nor their id", async ({
  page,
}) => {
  // `next dev` compiles the page on its first request, which can take over a minute.
  test.setTimeout(150_000);
  const card = await createObtainableCard();
  const player = await createPlayer();
  await grantCard(player.id, card.id, 3);
  await signIn(page, player);
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/rest\/v1\/user_cards/, async (route) => {
    await released;
    await route.continue();
  });

  const response = await page.request.get(`/fr/cards/${card.slug}`);
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).not.toContain("Dans votre collection · ×3");
  expect(html).not.toContain(player.id);

  await page.goto(`/fr/cards/${card.slug}`);
  await waitForPlayerHeader(page);
  // The session is known but the quantity is not: the zone stays empty.
  await expect(page.getByRole("link", { name: report.loginAction })).toHaveCount(0);
  await expect(page.getByText(fr.Catalog.notOwnedHint)).toHaveCount(0);
  release();
  const badge = fr.Catalog.ownedBadge.replace("{count}", "3");
  await expect(page.getByText(badge)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(fr.Catalog.notOwnedHint)).toHaveCount(0);
  // The badge sits in the title row, next to the title and the rarity.
  await expect(page.locator("div:has(> h1)").getByText(badge)).toBeVisible();
});

const report = fr.Catalog.report;
const reportButton = (page: Page) => page.getByRole("button", { name: report.open, exact: true });

/** The header fills once the session and the player's reads are done. */
async function waitForPlayerHeader(page: Page) {
  await expect(page.getByRole("banner").getByTitle(/\d+ pièces?$/)).toBeVisible({
    timeout: 20_000,
  });
}

async function insertOpenReport(player: Player, cardId: string) {
  const { error } = await player.client.from("card_reports").insert({
    user_id: player.id,
    card_id: cardId,
    reasons: ["image_framing"],
    comment: "Cadrage",
    locale: "fr",
  });
  if (error) throw error;
}

test("a player with an open report sees the report button disabled with the already-open note", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const card = await createObtainableCard();
  const player = await createPlayer();
  await insertOpenReport(player, card.id);
  await signIn(page, player);

  await page.goto(`/fr/cards/${card.slug}`);

  await expect(reportButton(page)).toBeDisabled({ timeout: 15_000 });
  await expect(page.getByText(report.alreadyOpen)).toBeVisible();
});

test("a player without the card nor a report gets the hint, a link to their collection, and the button turns already-open after a report without any page load", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const card = await createObtainableCard();
  const player = await createPlayer();
  await signIn(page, player);
  await page.goto(`/fr/cards/${card.slug}`);

  await expect(page.getByText(fr.Catalog.notOwnedHint)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("link", { name: fr.Catalog.ctaCollection })).toHaveAttribute(
    "href",
    `/fr/players/${player.id}/collection`,
  );
  await expect(reportButton(page)).toBeEnabled();

  let documentRequests = 0;
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.resourceType() === "document") {
      documentRequests += 1;
    }
  });
  await reportButton(page).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText(report.reasons.image_framing).click();
  await dialog.getByRole("button", { name: report.submit }).click();
  await expect(dialog.getByText(report.thanks)).toBeVisible({ timeout: 20_000 });
  await dialog.getByRole("button", { name: report.close }).click();

  await expect(reportButton(page)).toBeDisabled({ timeout: 10_000 });
  await expect(page.getByText(report.alreadyOpen)).toBeVisible();
  expect(documentRequests).toBe(0);
});

test("a visitor sees no badge and no report button, a login link back to the card, and the hint without a collection link", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const card = await createObtainableCard();

  await page.goto(`/fr/cards/${card.slug}`);

  await expect(page.getByRole("link", { name: report.loginAction })).toHaveAttribute(
    "href",
    `/fr/login?returnTo=%2Ffr%2Fcards%2F${card.slug}`,
    { timeout: 15_000 },
  );
  await expect(page.getByText(fr.Catalog.notOwnedHint)).toBeVisible();
  await expect(page.getByRole("link", { name: fr.Catalog.ctaCollection })).toHaveCount(0);
  await expect(reportButton(page)).toHaveCount(0);
  await expect(page.getByText("Dans votre collection")).toHaveCount(0);
});

test("when the browser reads fail, the player sees no badge, the hint, and an enabled report button", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const card = await createObtainableCard();
  const player = await createPlayer();
  await grantCard(player.id, card.id, 2);
  await insertOpenReport(player, card.id);
  await signIn(page, player);
  for (const pattern of [/\/rest\/v1\/user_cards/, /\/rest\/v1\/rpc\/has_open_card_report/]) {
    await page.route(pattern, (route) =>
      route.fulfill({ status: 500, contentType: "application/json", body: "{}" }),
    );
  }

  await page.goto(`/fr/cards/${card.slug}`);

  await expect(page.getByText(fr.Catalog.notOwnedHint)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Dans votre collection")).toHaveCount(0);
  await expect(reportButton(page)).toBeEnabled();
});

test("an unknown slug and a card that is not obtainable answer 404 with the brand page", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const card = await createObtainableCard();
  const retired = await admin.from("cards").update({ obtainable: false }).eq("id", card.id);
  if (retired.error) throw retired.error;

  for (const slug of [`inconnue-${randomUUID()}`, card.slug]) {
    const response = await page.goto(`/fr/cards/${slug}`);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: fr.NotFound.heading })).toBeVisible();
    await expect(page).toHaveTitle(`${fr.NotFound.title} · Wildia TCG`);
  }
});

test.describe("server render without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the cached card page holds no login link, no not-owned hint and no report button", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const card = await createObtainableCard();

    const response = await page.goto(`/fr/cards/${card.slug}`);

    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: report.loginAction })).toHaveCount(0);
    await expect(page.getByText(fr.Catalog.notOwnedHint)).toHaveCount(0);
    await expect(reportButton(page)).toHaveCount(0);
  });
});
