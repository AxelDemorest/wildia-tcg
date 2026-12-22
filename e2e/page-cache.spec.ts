import { expect, test, type APIRequestContext, type Page } from "./fixtures";
import {
  admin,
  cleanup,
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
