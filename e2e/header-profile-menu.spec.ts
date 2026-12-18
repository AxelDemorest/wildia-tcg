import { expect, test, type Page } from "./fixtures";
import { cleanup, createPlayer, uniqueName } from "../tests/integration/supabase";
import fr from "../messages/fr.json";

test.afterAll(cleanup);

// A cold `next dev` compiles the routes on first visit.
test.beforeEach(() => {
  test.setTimeout(120_000);
});

/** Signs a new player in on the home page; returns the profile button of the header. */
async function signInOnHome(page: Page) {
  const name = uniqueName("Menu E2E");
  const player = await createPlayer({ display_name: name });
  await page.goto("/fr/login");
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 60_000 });
  return { player, trigger: page.getByRole("banner").getByRole("button", { name }) };
}

/** A click on the page, away from the menu and from any link. */
async function clickOutside(page: Page) {
  await page.getByRole("heading", { level: 1 }).click();
}

test("the profile menu closes on a click outside, on Escape and on the avatar", async ({
  page,
}) => {
  const { trigger } = await signInOnHome(page);
  const menu = page.getByRole("menu");

  await trigger.click();
  await expect(menu).toBeVisible();
  await clickOutside(page);
  await expect(menu).toHaveCount(0);
  await expect(trigger).toHaveAttribute("aria-expanded", "false");

  await trigger.click();
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);

  await trigger.click();
  await expect(menu).toBeVisible();
  await trigger.click();
  await expect(menu).toHaveCount(0);
});

test("a menu item takes the player to the page and closes the menu", async ({ page }) => {
  const { player, trigger } = await signInOnHome(page);

  await trigger.click();
  await page.getByRole("menuitem", { name: fr.Home.collection }).click();

  await expect(page).toHaveURL(new RegExp(`/fr/players/${player.id}/collection$`), {
    timeout: 60_000,
  });
  await expect(page.getByRole("menu")).toHaveCount(0);
});

// The closed panel ignores clicks while it fades out. If the browser never runs that exit
// animation (animations turned off by a setting or an extension), the panel must still leave:
// otherwise it stays on screen, closed and unclickable.
test("the profile menu leaves the page even when the browser runs no exit animation", async ({
  page,
}) => {
  const { trigger } = await signInOnHome(page);
  await page.addStyleTag({ content: ".header-profile-menu { animation: none !important; }" });
  const menu = page.getByRole("menu");

  await trigger.click();
  await expect(menu).toBeVisible();
  await clickOutside(page);
  await expect(menu).toHaveCount(0);

  await trigger.click();
  await expect(menu).toBeVisible();
  await page.getByRole("menuitem", { name: fr.Home.profile }).click();
  await expect(menu).toHaveCount(0);
});
