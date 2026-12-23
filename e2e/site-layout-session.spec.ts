import { expect, test, type Page } from "./fixtures";
import { randomUUID } from "node:crypto";
import {
  addTeamMember,
  admin,
  cleanup,
  createPlayer,
  deletePlayer,
  setPlayerBalance,
  type Player,
  uniqueName,
} from "../tests/integration/supabase";

test.afterAll(cleanup);

async function signIn(page: Page, player: Player) {
  await page.goto("/fr/login");
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
}

/** Waits until the home page's client has finished its reads: the header shows the player's balance. */
async function waitForPlayerHeader(page: Page) {
  const header = page.getByRole("banner");
  await expect(header.getByRole("button", { name: /\S/ }).first()).toBeVisible({ timeout: 20_000 });
  await expect(header.getByTitle(/\d+ pièces?$/)).toBeVisible({ timeout: 20_000 });
}

test("a signed-in player's header is filled by the browser, not by the server HTML", async ({
  page,
}) => {
  // `next dev` compiles the page on its first request, which can take over a minute.
  test.setTimeout(150_000);
  const name = uniqueName("Layout E2E");
  const player = await createPlayer({ display_name: name });
  await signIn(page, player);
  const authUserRequests = countAuthUserRequests(page);

  const response = await page.request.get("/fr/legal/cookies");
  expect(response.status()).toBe(200);
  expect(await response.text()).not.toContain(name);

  await page.goto("/fr/legal/cookies");
  const header = page.getByRole("banner");
  await expect(header.getByRole("button", { name })).toBeVisible({ timeout: 15_000 });
  expect(authUserRequests()).toBe(0);
  await expect(header.getByRole("link", { name: "Ma collection" })).toHaveAttribute(
    "href",
    `/fr/players/${player.id}/collection`,
  );
});

test("a session whose account was deleted elsewhere shows the visitor header, with no balance error, and stays signed out after a reload", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const player = await createPlayer();
  await signIn(page, player);
  await waitForPlayerHeader(page);
  const { error } = await deletePlayer(player);
  expect(error).toBeNull();

  const authUserRequests = countAuthUserRequests(page);
  const messages: string[] = [];
  page.on("console", (message) => messages.push(message.text()));

  await page.goto("/fr/legal/cookies");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Connexion" }).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(header.getByRole("button", { name: "Joueur" })).toHaveCount(0);
  expect(messages.filter((text) => /Balance unreadable|profile not found/.test(text))).toEqual([]);
  expect(authUserRequests()).toBeGreaterThanOrEqual(1);

  await page.reload();
  await expect(header.getByRole("link", { name: "Connexion" }).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(header.getByRole("button", { name: "Joueur" })).toHaveCount(0);
});

test("when the account is gone but the verification fails, the player is kept and the balance is not read", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const player = await createPlayer();
  await signIn(page, player);
  await waitForPlayerHeader(page);
  const { error } = await deletePlayer(player);
  expect(error).toBeNull();

  await page.route(/\/auth\/v1\/user/, (route) =>
    route.fulfill({ status: 500, contentType: "application/json", body: "{}" }),
  );
  let economyReads = 0;
  page.on("request", (request) => {
    if (REST_SYNC_ECONOMY.test(request.url())) economyReads += 1;
  });
  const messages: string[] = [];
  page.on("console", (message) => messages.push(message.text()));

  await page.goto("/fr/legal/cookies");
  const header = page.getByRole("banner");
  await expect(header.getByRole("button", { name: "Joueur" })).toBeVisible({ timeout: 15_000 });
  const balance = header.getByLabel("Solde indisponible");
  await expect(balance).toBeVisible({ timeout: 15_000 });
  await expect(balance).toContainText("—");
  expect(economyReads).toBe(0);
  expect(messages.filter((text) => /Balance unreadable|profile not found/.test(text))).toEqual([]);
});

const AUTH_USER_PATH = "/auth/v1/user";

/** Counts the browser's requests to Supabase Auth's `getUser` endpoint. */
function countAuthUserRequests(page: Page): () => number {
  let count = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith(AUTH_USER_PATH)) count += 1;
  });
  return () => count;
}

const REST_PROFILES = /\/rest\/v1\/profiles/;
const REST_SYNC_ECONOMY = /\/rest\/v1\/rpc\/sync_user_economy/;

test("a player without pseudo gets balance, footer links, salon input and pseudo banner from the browser, with no POST to the site", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const player = await createPlayer();
  await setPlayerBalance(player.id, 420);
  await signIn(page, player);

  const origin = new URL(page.url()).origin;
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().startsWith(origin)) {
      posts.push(request.url());
    }
  });

  await page.goto("/fr/legal/cookies");
  await expect(page.getByRole("banner").getByTitle("420 pièces")).toBeVisible({ timeout: 15_000 });
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Ma collection" })).toHaveAttribute(
    "href",
    `/fr/players/${player.id}/collection`,
  );
  await expect(footer.getByRole("link", { name: "Mon profil" })).toHaveAttribute(
    "href",
    `/fr/players/${player.id}`,
  );
  await expect(page.getByRole("region", { name: "Choisissez un pseudo" })).toBeVisible();

  // The salon column only exists on the home page (CYR-145 makes it visible elsewhere).
  await page.goto("/fr");
  await expect(page.getByPlaceholder("Écrire un message…")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("log", { name: "Messages du salon" })).not.toHaveAttribute(
    "aria-busy",
    "true",
  );
  expect(posts).toEqual([]);

  const response = await page.request.get("/fr/legal/cookies");
  expect(response.status()).toBe(200);
  expect(await response.text()).not.toContain(player.id);
});

test("a visitor reads the salon feed in the browser, not in the server HTML, and gets the visitor header and footer", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const author = await createPlayer({ display_name: uniqueName("Salon Layout") });
  const message = uniqueName("Bonjour layout");
  const { error } = await author.client.rpc("send_salon_message", {
    p_body: message,
    p_locale: "fr",
  });
  expect(error).toBeNull();

  const response = await page.request.get("/fr/legal/cookies");
  expect(response.status()).toBe(200);
  expect(await response.text()).not.toContain(message);

  await page.goto("/fr/legal/cookies");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Connexion" }).first(),
  ).toBeVisible({ timeout: 15_000 });
  for (const name of ["Ma collection", "Mon profil"]) {
    await expect(page.getByRole("banner").getByRole("link", { name })).toHaveCount(0);
    await expect(page.getByRole("contentinfo").getByRole("link", { name })).toHaveCount(0);
  }

  // The salon column only exists on the home page (CYR-145 makes it visible elsewhere).
  const home = await page.request.get("/fr");
  expect(home.status()).toBe(200);
  expect(await home.text()).not.toContain(message);

  await page.goto("/fr");
  await expect(page.getByRole("log", { name: "Messages du salon" })).toContainText(message, {
    timeout: 15_000,
  });
  await expect(page.getByRole("link", { name: "Connectez-vous pour écrire" })).toBeVisible();
});

test("when the browser cannot read the profile nor the balance, the header shows the unavailable balance and Joueur, without the pseudo banner", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const player = await createPlayer();
  await signIn(page, player);

  for (const pattern of [REST_PROFILES, REST_SYNC_ECONOMY]) {
    await page.route(pattern, (route) =>
      route.fulfill({ status: 500, contentType: "application/json", body: "{}" }),
    );
  }

  const authUserRequests = countAuthUserRequests(page);
  await page.goto("/fr/legal/cookies");
  const header = page.getByRole("banner");
  const balance = header.getByLabel("Solde indisponible");
  await expect(balance).toBeVisible({ timeout: 15_000 });
  expect(authUserRequests()).toBe(0);
  await expect(balance).toHaveAttribute("title", "Erreur de synchronisation économie");
  await expect(balance).toContainText("—");
  await expect(header.getByRole("button", { name: "Joueur" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Choisissez un pseudo" })).toHaveCount(0);
});

test("the stats bar is filled by the browser: the server HTML has none of it and the players count shows", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const html = await (await page.request.get("/fr/legal/cookies")).text();
  // "Joueurs inscrits" is in the messages payload of every page: look at the markup instead.
  expect(html).not.toContain('aria-label="Statistiques du jeu"');
  expect(html).not.toMatch(/data-site-stats[^>]*>\s*<ul/);

  await page.goto("/fr/legal/cookies");
  const players = page
    .getByRole("list", { name: "Statistiques du jeu" })
    .getByRole("listitem")
    .filter({ hasText: "Joueurs inscrits" });
  await expect(players).toBeVisible({ timeout: 15_000 });
  const count = Number.parseInt(
    ((await players.innerText()).match(/[\d\s  .,]+/) ?? [""])[0].replace(/\D/g, ""),
    10,
  );
  expect(count).toBeGreaterThanOrEqual(1);
});

test("the footer copyright line carries the year in the server HTML, and the browser shows its own current year", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const html = await (await page.request.get("/fr/legal/cookies")).text();
  expect(html).toMatch(/© \d{4} WILDIA TCG/);

  // The server renders the real year: only a browser whose clock says otherwise tells the two apart.
  await page.clock.setFixedTime(new Date("2031-06-15T12:00:00Z"));
  await page.goto("/fr/legal/cookies");
  await expect(page.getByRole("contentinfo")).toContainText("© 2031 WILDIA TCG", {
    timeout: 15_000,
  });
});

test("an empty answer of the stats route (null) leaves the stats bar empty", async ({ page }) => {
  test.setTimeout(150_000);
  await page.route(/\/api\/site-stats/, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "null" }),
  );

  await page.goto("/fr/legal/cookies");
  await expect(page.getByRole("contentinfo")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("[data-site-stats]")).toHaveCount(1);
  await expect(page.getByRole("list", { name: "Statistiques du jeu" })).toHaveCount(0);
});

const REST_AMBIANCE = /\/rest\/v1\/player_ambiance/;

/** The ambiance player of the site: a region with this label, drawn by the browser only. */
const ambiance = (page: Page) => page.getByRole("region", { name: "Ambiance sonore" });

test("a visitor gets the ambiance player on a legal page, without any read of an ambiance preference", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const reads: string[] = [];
  page.on("request", (request) => {
    if (REST_AMBIANCE.test(request.url())) reads.push(request.url());
  });

  await page.goto("/fr/legal/cookies");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Connexion" }).first(),
  ).toBeVisible({ timeout: 15_000 });
  await expect(ambiance(page)).toBeVisible({ timeout: 15_000 });
  expect(reads).toEqual([]);
});

test("a player who muted the ambiance never gets the player: the browser read the preference, and the region never appeared", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const player = await createPlayer();
  const { error } = await admin
    .from("player_ambiance")
    .update({ mute_by_default: true })
    .eq("user_id", player.id);
  expect(error).toBeNull();
  await signIn(page, player);
  await waitForPlayerHeader(page);

  // The region must never be drawn, not even for a moment before the preference is read.
  await page.addInitScript(() => {
    const w = window as unknown as { __ambianceSeen: boolean };
    w.__ambianceSeen = false;
    const look = () => {
      if (document.querySelector('[aria-label="Ambiance sonore"], audio')) w.__ambianceSeen = true;
    };
    new MutationObserver(look).observe(document, { childList: true, subtree: true });
    look();
  });
  const audioRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/audio/background_ambiance_wildia")) {
      audioRequests.push(request.url());
    }
  });

  const preference = page.waitForResponse(REST_AMBIANCE, { timeout: 30_000 });
  await page.goto("/fr/legal/cookies");
  expect((await preference).status()).toBe(200);
  await expect(page.getByRole("banner").getByRole("button", { name: /\S/ }).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole("banner").getByTitle(/\d+ pièces?$/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(ambiance(page)).toHaveCount(0);
  expect(
    await page.evaluate(() => (window as unknown as { __ambianceSeen: boolean }).__ambianceSeen),
  ).toBe(false);
  expect(audioRequests).toEqual([]);
});

test("a player whose ambiance preference cannot be read still gets the player", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const player = await createPlayer();
  await signIn(page, player);
  await waitForPlayerHeader(page);
  await page.route(REST_AMBIANCE, (route) =>
    route.fulfill({ status: 500, contentType: "application/json", body: "{}" }),
  );

  await page.goto("/fr/legal/cookies");
  await expect(ambiance(page)).toBeVisible({ timeout: 15_000 });
});

test("a player who mutes the ambiance in the settings loses the player without a reload", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const player = await createPlayer();
  await signIn(page, player);
  await page.goto(`/fr/players/${player.id}/settings`);
  await expect(ambiance(page)).toBeVisible({ timeout: 15_000 });

  let reloads = 0;
  // Only a document request is a real page load (a Server Action's refresh() is not).
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.resourceType() === "document") reloads += 1;
  });
  await page.getByLabel("Couper l’ambiance sonore au lancement").check();
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Profil enregistré.")).toBeVisible({ timeout: 20_000 });
  await expect(ambiance(page)).toHaveCount(0, { timeout: 15_000 });
  expect(reloads).toBe(0);
});

const createdCodeIds: string[] = [];
test.afterAll(async () => {
  if (createdCodeIds.length > 0) {
    await admin.from("advantage_codes").delete().in("id", createdCodeIds);
  }
});

test("redeeming an advantage code updates the header balance without a reload", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const player = await createPlayer();
  await setPlayerBalance(player.id, 100);
  const code = `A${randomUUID().replaceAll("-", "").slice(0, 12)}`.toUpperCase();
  const { data, error } = await admin.rpc("admin_create_advantage_code", {
    p_code: code,
    p_usage: "per_player",
    p_reward_kind: "coins",
    p_coin_amount: 500,
    p_cards: [],
    p_author_id: null,
  });
  if (error) throw error;
  createdCodeIds.push(data as string);

  await signIn(page, player);
  await page.goto(`/fr/players/${player.id}/settings`);
  const header = page.getByRole("banner");
  await expect(header.getByTitle("100 pièces")).toBeVisible({ timeout: 15_000 });

  let reloads = 0;
  // The Server Action's refresh() replaces the same URL in the history (framenavigated fires):
  // only a document request is a real page load.
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.resourceType() === "document") reloads += 1;
  });
  await page.getByLabel("Code", { exact: true }).fill(code);
  await page.getByRole("button", { name: "Activer" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Vous avez reçu" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(header.getByTitle("600 pièces")).toBeVisible({ timeout: 15_000 });
  expect(reloads).toBe(0);
});

test("the salon shows a fresh message even when the Realtime websocket is closed", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const author = await createPlayer({ display_name: uniqueName("Salon Sans WS") });
  const message = uniqueName("Sans websocket");
  const { error } = await author.client.rpc("send_salon_message", {
    p_body: message,
    p_locale: "fr",
  });
  expect(error).toBeNull();

  await page.routeWebSocket(/\/realtime\/v1\//, (ws) => ws.close());
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/fr");
  await expect(page.getByRole("log", { name: "Messages du salon" })).toContainText(message, {
    timeout: 15_000,
  });
});

test("the salon log is busy while its first read is pending, and no longer once it completes", async ({
  page,
}) => {
  test.setTimeout(150_000);
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/rest\/v1\/salon_messages/, async (route) => {
    await gate;
    await route.continue();
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/fr");
  const log = page.getByRole("log", { name: "Messages du salon" });
  try {
    await expect(log).toHaveAttribute("aria-busy", "true", { timeout: 15_000 });
  } finally {
    release();
  }
  await expect(log).not.toHaveAttribute("aria-busy", "true", { timeout: 15_000 });
});

async function setComingSoon(value: boolean): Promise<void> {
  const { error } = await admin.from("site_settings").update({ coming_soon: value }).eq("id", true);
  if (error) throw error;
}

test("with coming-soon mode on, only a super administrateur sees the staff banner on a legal page", async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const { data, error } = await admin.from("site_settings").select("coming_soon").single();
  if (error) throw error;
  const original = data.coming_soon as boolean;

  const banner = (target: Page) => target.getByRole("region", { name: "Mode coming soon actif" });
  const bannerRead = (target: Page) =>
    target.waitForResponse(/\/rest\/v1\/rpc\/sees_coming_soon_staff_banner/, {
      timeout: 30_000,
    });

  try {
    const moderator = await createPlayer();
    await addTeamMember(moderator.id, "moderator");
    const plain = await createPlayer();
    const boss = await createPlayer();
    await addTeamMember(boss.id, "super_admin");
    await setComingSoon(true);

    for (const [who, expected] of [
      [moderator, 0],
      [plain, 0],
      [boss, 1],
    ] as const) {
      const context = await browser.newContext();
      try {
        const own = await context.newPage();
        await signIn(own, who);
        const read = bannerRead(own);
        await own.goto("/fr/legal/cookies");
        const response = await read;
        expect(response.status()).toBe(200);
        await expect(banner(own)).toHaveCount(expected);
      } finally {
        await context.close();
      }
    }
  } finally {
    await setComingSoon(original);
    if (!original) {
      // Works around CYR-146: for up to ~10 s after the mode goes off, the proxy's per-instance
      // cache and the coming-soon page's permanentRedirect can loop (ERR_TOO_MANY_REDIRECTS).
      // Remove this tolerance when CYR-146 is fixed.
      await expect
        .poll(
          async () => {
            const context = await browser.newContext();
            try {
              const page = await context.newPage();
              await page.goto("/fr/boosters");
              return new URL(page.url()).pathname;
            } catch (error) {
              if (String(error).includes("ERR_TOO_MANY_REDIRECTS")) return "redirect-loop";
              throw error;
            } finally {
              await context.close();
            }
          },
          { timeout: 20_000 },
        )
        .toBe("/fr/boosters");
    }
  }
});
