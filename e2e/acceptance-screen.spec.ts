import { expect, test, type Page } from "./fixtures";
import {
  acceptedAtOf,
  acceptedVersionOf,
  admin,
  cleanup,
  createPlayer,
  setAcceptedVersion,
  type Player,
} from "../tests/integration/supabase";
import { formatEffectiveDate } from "../lib/legal/effective-date";
import { CURRENT_LEGAL_VERSION } from "../lib/legal/legal-version";
import fr from "../messages/fr.json";

test.afterAll(cleanup);

// A cold `next dev` compiles the routes on first visit.
test.beforeEach(() => {
  test.setTimeout(120_000);
});

// Exact: the label is a substring of the old one, which carried the age.
const BOX = "J’accepte les CGU et la politique de confidentialité";

async function signInFrom(page: Page, player: Player, path: string) {
  await page.goto(path);
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

test("a player whose accepted version is outdated sees the update wording with the date, accepts, and is not asked again at the next sign-in", async ({
  page,
}) => {
  const player = await createPlayer(undefined, { acceptedVersion: "2026-01-01" });

  await test.step("the sign-in lands on the screen, with the update wording and the effective date", async () => {
    await signInFrom(page, player, "/fr/login?returnTo=%2Ffr%2Fboosters");

    await expect(page).toHaveURL(/\/fr\/acceptance\?returnTo=%2Ffr%2Fboosters$/, {
      timeout: 20_000,
    });
    await expect(page.getByText(formatEffectiveDate(CURRENT_LEGAL_VERSION, "fr"))).toBeVisible();
    // The age is information only: a plain line next to the box, not part of its label.
    await expect(page.getByText("Le jeu est destiné aux 16 ans et plus.")).toBeVisible();
  });

  await test.step("accepting records the current version, moves accepted_at forward and goes on to the page asked for", async () => {
    const acceptedAtBefore = await acceptedAtOf(player.id);
    await page.getByRole("checkbox", { name: BOX, exact: true }).check();
    await page.getByRole("button", { name: "Accepter et continuer" }).click();

    await expect(page).toHaveURL(/\/fr\/boosters$/, { timeout: 20_000 });
    expect(await acceptedVersionOf(player.id)).toBe(CURRENT_LEGAL_VERSION);
    const acceptedAtAfter = await acceptedAtOf(player.id);
    expect(acceptedAtBefore).not.toBeNull();
    expect(new Date(acceptedAtAfter!).getTime()).toBeGreaterThan(
      new Date(acceptedAtBefore!).getTime(),
    );
  });

  await test.step("after a sign-out and a new sign-in, the player goes straight to the page", async () => {
    await page.getByRole("banner").locator('button[aria-haspopup="menu"]').click();
    await page.getByRole("menuitem", { name: fr.Home.logout }).click();
    await expect(page).toHaveURL(/\/fr\/login/, { timeout: 20_000 });
    await signInFrom(page, player, "/fr/login?returnTo=%2Ffr%2Fboosters");

    await expect(page).toHaveURL(/\/fr\/boosters$/, { timeout: 20_000 });
  });
});

test("a player with no stored version can sign out from the screen, and deleting the account from it removes it", async ({
  page,
}) => {
  const player = await createPlayer(undefined, { acceptedVersion: null });

  await test.step("the sign-in lands on the screen", async () => {
    await signInFrom(page, player, "/fr/login");
    await expect(page).toHaveURL(/\/fr\/acceptance/, { timeout: 20_000 });
  });

  await test.step("« Se déconnecter » leads to the login, as a visitor", async () => {
    await page.getByRole("button", { name: "Se déconnecter" }).click();

    await expect(page).toHaveURL(/\/fr\/login/, { timeout: 20_000 });
    // Login sits outside the site shell. The heading is only rendered once the session is gone.
    await expect(page.getByRole("heading", { name: "Connexion", exact: true })).toBeVisible();
  });

  await test.step("signing in again shows the screen again", async () => {
    await signInFrom(page, player, "/fr/login");
    await expect(page).toHaveURL(/\/fr\/acceptance/, { timeout: 20_000 });
  });

  await test.step("deleting the account from the screen leads to the home with the notice", async () => {
    const texts = fr.AccountDeletion;
    const zone = page.getByRole("region", { name: texts.title });
    await zone.getByRole("textbox").fill("SUPPRIMER");
    await zone.getByRole("button", { name: texts.submit }).click();

    await expect(page).toHaveURL(/\/fr\?notice=account-deleted/, { timeout: 20_000 });
    const { data } = await admin.auth.admin.getUserById(player.id);
    expect(data.user).toBeNull();
  });
});

// The sb-<ref>-auth-token cookie: "base64-" + base64url(JSON session), in chunks when long.
const AUTH_COOKIE = /^(sb-.+-auth-token)(\.\d+)?$/;

async function authSession(
  page: Page,
): Promise<{ name: string; session: Record<string, unknown> }> {
  const cookies = (await page.context().cookies()).filter((c) => AUTH_COOKIE.test(c.name));
  const name = AUTH_COOKIE.exec(cookies[0].name)![1];
  const value = cookies
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }))
    .map((c) => c.value)
    .join("");
  const json = Buffer.from(value.replace(/^base64-/, ""), "base64url").toString("utf8");
  return { name, session: JSON.parse(json) };
}

async function expireAccessToken(page: Page) {
  const { name, session } = await authSession(page);
  const value = `base64-${Buffer.from(JSON.stringify({ ...session, expires_at: 1 })).toString("base64url")}`;
  const domain = new URL(page.url()).hostname;
  await page.context().clearCookies({ name: new RegExp(`^${name}`) });
  const chunks = value.match(/.{1,3180}/g)!;
  await page.context().addCookies(
    chunks.map((chunk, index) => ({
      name: chunks.length === 1 ? name : `${name}.${index}`,
      value: chunk,
      domain,
      path: "/",
    })),
  );
}

test.describe("a pending player on a path that hides the locale", () => {
  for (const path of ["/fr/legal/.%09./boosters"]) {
    test(`is held on the acceptance screen, not let through to the shop (${path})`, async ({
      page,
    }) => {
      const player = await createPlayer(undefined, { acceptedVersion: null });
      await signInFrom(page, player, "/fr/login");
      await expect(page).toHaveURL(/\/fr\/acceptance/, { timeout: 20_000 });

      // The raw path, as the server receives it: the proxy must answer with the redirect itself.
      const raw = await page.context().request.get(path, { maxRedirects: 0 });
      expect(raw.status()).toBeGreaterThanOrEqual(300);
      expect(raw.status()).toBeLessThan(400);
      expect(new URL(raw.headers()["location"], "http://n.invalid").pathname).toBe(
        "/fr/acceptance",
      );

      await page.goto(path);
      await expect(page).toHaveURL(/\/fr\/acceptance/, { timeout: 20_000 });
    });
  }
});

test("a pending player who signs in from a login with a returnTo that has no locale is held on the screen with it, and lands there once accepted", async ({
  page,
}) => {
  const player = await createPlayer(undefined, { acceptedVersion: null });

  await signInFrom(page, player, "/fr/login?returnTo=%2Fboosters");
  await expect(page).toHaveURL(/\/fr\/acceptance\?returnTo=%2Fboosters$/, { timeout: 20_000 });

  await page.getByRole("checkbox", { name: BOX, exact: true }).check();
  await page.getByRole("button", { name: "Accepter et continuer" }).click();

  await expect(page).toHaveURL(/\/fr\/boosters$/, { timeout: 20_000 });
  expect(await acceptedVersionOf(player.id)).toBe(CURRENT_LEGAL_VERSION);
});

test("a player whose version became outdated can still save their profile: only page reads are held", async ({
  page,
}) => {
  const player = await createPlayer();
  await signInFrom(page, player, "/fr/login");
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
  await page.goto(`/fr/players/${player.id}/settings`);
  await expect(page.getByLabel("Pseudo affiché")).toBeVisible();

  await setAcceptedVersion(player.id, "2026-01-01");
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(page.getByText(fr.Profile.saved)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/fr/players/${player.id}/settings$`));
});

test("the screen sends a visitor to the login and a player with the current version to the page, both keeping returnTo", async ({
  page,
}) => {
  await test.step("a visitor lands on the login with the same returnTo", async () => {
    await page.goto("/fr/acceptance?returnTo=%2Ffr%2Fboosters");

    await expect(page).toHaveURL(/\/fr\/login\?/, { timeout: 20_000 });
    const url = new URL(page.url());
    expect(url.pathname).toBe("/fr/login");
    expect(url.searchParams.get("returnTo")).toBe("/fr/boosters");
  });

  await test.step("a player with the current version lands on the page", async () => {
    const player = await createPlayer();
    await signInFrom(page, player, "/fr/login");
    await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });

    await page.goto("/fr/acceptance?returnTo=%2Ffr%2Fboosters");

    await expect(page).toHaveURL(/\/fr\/boosters$/, { timeout: 20_000 });
  });
});

test("the redirect to the screen carries the refreshed session of a player whose access token expired", async ({
  page,
}) => {
  const player = await createPlayer(undefined, { acceptedVersion: null });
  await signInFrom(page, player, "/fr/login");
  await expect(page).toHaveURL(/\/fr\/acceptance/, { timeout: 20_000 });
  await expireAccessToken(page);

  const redirect = await page.context().request.get("/fr/boosters", { maxRedirects: 0 });

  expect(redirect.status()).toBeGreaterThanOrEqual(300);
  expect(new URL(redirect.headers()["location"], "http://n.invalid").pathname).toBe(
    "/fr/acceptance",
  );
  const setCookies = redirect
    .headersArray()
    .filter((h) => h.name.toLowerCase() === "set-cookie")
    .map((h) => h.value);
  expect(setCookies.some((cookie) => AUTH_COOKIE.test(cookie.split("=")[0]))).toBe(true);

  await page.goto("/fr/acceptance");
  await expect(page.getByRole("button", { name: "Se déconnecter" })).toBeVisible();
  const refreshed = (await authSession(page)).session.expires_at as number;
  expect(refreshed).toBeGreaterThan(Date.now() / 1000);
});
