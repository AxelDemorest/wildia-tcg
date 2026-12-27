import { expect, test, type Page } from "./fixtures";
import { cleanup, createPlayer, type Player } from "../tests/integration/supabase";
import fr from "../messages/fr.json";

// The home page is served from cache (CYR-144): the buttons that depend on the player are chosen by
// the browser, once it has read the session.
test.afterAll(cleanup);

async function signIn(page: Page, player: Player) {
  await page.goto("/fr/login");
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
}

/** The call to action at the bottom of the home page: the section holding the given heading. */
function bottomCta(page: Page, heading: string) {
  return page.locator("section").filter({ has: page.getByRole("heading", { name: heading }) });
}

test("a visitor gets the sign-up buttons in the hero and at the bottom of the home page", async ({
  page,
}) => {
  // `next dev` compiles the page on its first request, which can take over a minute.
  test.setTimeout(150_000);
  await page.goto("/fr");

  const hero = page.locator('[data-tour="welcome"]');
  await expect(hero.getByRole("link", { name: fr.Home.heroCtaJoin })).toHaveAttribute(
    "href",
    "/fr/signup",
    { timeout: 20_000 },
  );
  await expect(hero.getByRole("link", { name: fr.Home.heroCtaBooster })).toHaveCount(0);

  const bottom = bottomCta(page, fr.Home.ctaTitle);
  await expect(bottom.getByRole("link", { name: fr.Home.heroCtaJoin })).toHaveAttribute(
    "href",
    "/fr/signup",
  );
  await expect(bottom.getByText(fr.Home.ctaNote)).toBeVisible();
  await expect(page.getByRole("heading", { name: fr.Home.ctaTitleUser })).toHaveCount(0);
});

test("a signed-in player gets the booster buttons in the hero and at the bottom of the home page", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const player = await createPlayer();
  await signIn(page, player);

  const hero = page.locator('[data-tour="welcome"]');
  await expect(hero.getByRole("link", { name: fr.Home.heroCtaBooster })).toHaveAttribute(
    "href",
    "/fr/boosters",
    { timeout: 20_000 },
  );
  await expect(hero.getByRole("link", { name: fr.Home.heroCtaJoin })).toHaveCount(0);

  const bottom = bottomCta(page, fr.Home.ctaTitleUser);
  await expect(bottom.getByRole("link", { name: fr.Home.heroCtaBooster })).toHaveAttribute(
    "href",
    "/fr/boosters",
  );
  await expect(page.getByText(fr.Home.ctaNote)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: fr.Home.ctaTitle })).toHaveCount(0);
});
