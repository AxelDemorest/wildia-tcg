import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "./fixtures";
import {
  admin,
  cardSlugOf,
  cleanup,
  createCatalogCard,
  createPlayer,
  uniqueName,
  type Player,
} from "../tests/integration/supabase";
import fr from "../messages/fr.json";

// What the CDN may keep: only a production build answers with the cache headers, so these journeys
// run in CI (`next build` + `next start`). Locally: CI=1 E2E_PORT=3100 npx playwright test e2e/page-cache.spec.ts
test.skip(!process.env.CI, "needs a production build: the dev server never caches");
test.afterAll(cleanup);

const PAGE = "/fr/legal/cookies";

/** The cache state Next reports for a request of the page, after one request to warm it. */
async function cacheStateOf(request: APIRequestContext, path = PAGE) {
  const response = await request.get(path);
  expect(response.status()).toBe(200);
  return {
    state: response.headers()["x-nextjs-cache"],
    cacheControl: response.headers()["cache-control"] ?? "",
  };
}

async function signInFrom(page: Page, player: Player, path: string) {
  await page.goto(path);
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

test("a legal page is served from cache, and not revalidated every minute because of the stats", async ({
  request,
}) => {
  await request.get(PAGE);
  const second = await cacheStateOf(request);

  expect(["HIT", "STALE"]).toContain(second.state);
  expect(second.cacheControl).not.toContain("s-maxage=60");
});

test("the stats route returns the three counts and may be cached for a minute", async ({
  request,
}) => {
  const response = await request.get("/api/site-stats");

  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("s-maxage=60");
  const stats = await response.json();
  expect(Object.keys(stats).sort()).toEqual(["boostersOpenedToday", "players", "species"]);
  for (const count of Object.values(stats)) {
    expect(typeof count).toBe("number");
  }
});

test("signing in, accepting the CGU, skipping the tutorial, saving a pseudo and signing out do not purge the cached page", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const player = await createPlayer(undefined, { acceptedVersion: "2026-01-01" });
  const { error } = await admin
    .from("player_tutorials")
    .update({ completed_at: null })
    .eq("user_id", player.id);
  expect(error).toBeNull();

  // Warm the cache: the next requests are served from it.
  await request.get(PAGE);
  expect((await cacheStateOf(request)).state).toBe("HIT");

  await signInFrom(page, player, "/fr/login?returnTo=%2Ffr");
  await expect(page).toHaveURL(/\/fr\/acceptance/, { timeout: 20_000 });
  await page
    .getByRole("checkbox", {
      name: "J’accepte les CGU et la politique de confidentialité",
      exact: true,
    })
    .check();
  await page.getByRole("button", { name: "Accepter et continuer" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: 20_000 });
  await dialog.getByRole("button", { name: fr.Tutorial.skip }).click();
  await expect(dialog).toHaveCount(0);

  await page.goto(`/fr/players/${player.id}/settings`);
  await page.getByLabel("Pseudo affiché").fill(uniqueName("Cache E2E"));
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Profil enregistré.")).toBeVisible();

  await page.getByRole("banner").locator('button[aria-haspopup="menu"]').click();
  await page.getByRole("menuitem", { name: fr.Home.logout }).click();
  await expect(page).toHaveURL(/\/fr\/login/, { timeout: 20_000 });

  // Not purged: the page is still the cached one (a purge answers MISS, or STALE while it rebuilds).
  expect((await cacheStateOf(request)).state).toBe("HIT");
});

test("a card page created after the build is served from cache for an hour", async ({
  request,
}) => {
  const cardId = await createCatalogCard("common", uniqueName("Cache carte"));
  const path = `/fr/cards/${await cardSlugOf(cardId)}`;

  const first = await request.get(path);
  expect(first.status()).toBe(200);
  const second = await cacheStateOf(request, path);

  expect(second.state).toBe("HIT");
  expect(second.cacheControl).toContain("s-maxage=3600");
});

test("a player sending a card report from the page does not purge the cached card page", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const cardId = await createCatalogCard("common", uniqueName("Cache signalement"));
  const path = `/fr/cards/${await cardSlugOf(cardId)}`;
  const player = await createPlayer();
  await request.get(path);
  expect((await cacheStateOf(request, path)).state).toBe("HIT");

  await signInFrom(page, player, `/fr/login?returnTo=${encodeURIComponent(path)}`);
  await expect(page).toHaveURL(new RegExp(`${path}$`), { timeout: 20_000 });
  const open = page.getByRole("button", { name: fr.Catalog.report.open, exact: true });
  await open.click({ timeout: 20_000 });
  const dialog = page.getByRole("dialog");
  await dialog.getByText(fr.Catalog.report.reasons.image_framing).click();
  await dialog.getByRole("button", { name: fr.Catalog.report.submit }).click();
  await expect(dialog.getByText(fr.Catalog.report.thanks)).toBeVisible({ timeout: 20_000 });

  expect((await cacheStateOf(request, path)).state).toBe("HIT");
});

test("an unknown card slug answers 404 with the brand page, cached", async ({ page, request }) => {
  test.setTimeout(120_000);
  const unknown = `/fr/cards/inconnue-${randomUUID()}`;

  const first = await page.goto(unknown);
  expect(first?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: fr.NotFound.heading })).toBeVisible();
  const second = await request.get(unknown);
  expect(second.status()).toBe(404);
  expect(second.headers()["x-nextjs-cache"]).toBe("HIT");
});

test("the home page and the catalogue are served from cache, a filtered catalogue link too", async ({
  request,
}) => {
  for (const path of ["/fr", "/fr/cards", "/fr/cards?rarity=epic&q=lynx&page=2"]) {
    await request.get(path);
    expect(["HIT", "STALE"], path).toContain((await cacheStateOf(request, path)).state);
  }
  expect((await cacheStateOf(request, "/fr/cards")).cacheControl).toContain("s-maxage=3600");
});

test("a signed-in player gets the cached home page and catalogue, without their data", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const name = uniqueName("Cache accueil");
  const player = await createPlayer({ display_name: name });
  await signInFrom(page, player, "/fr/login?returnTo=%2Ffr");
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });

  // `page.request` sends the player's cookies: the answer is still the cached page.
  for (const path of ["/fr", "/fr/cards"]) {
    await page.request.get(path);
    const response = await page.request.get(path);
    expect(response.status()).toBe(200);
    expect(["HIT", "STALE"], path).toContain(response.headers()["x-nextjs-cache"]);
    const html = await response.text();
    expect(html, path).not.toContain(player.id);
    expect(html, path).not.toContain(name);
  }
});
