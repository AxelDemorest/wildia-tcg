import { expect, test, type Browser, type Page } from "./fixtures";
import {
  addTeamMember,
  admin,
  cleanup,
  createPlayer,
  type Player,
  uniqueName,
} from "../tests/integration/supabase";

// Coming-soon mode from the Paramètres page (CYR-133): a super administrator closes the site,
// visitors are sent to the waiting page while the super administrator still sees the site with a
// banner, then opens it again. site_settings is global: the test puts the mode back, then waits
// until a visitor sees the site again, so the next journeys find it open. Each server instance
// keeps the mode 10 s: every check of the other side waits up to 15 s.
test.afterAll(cleanup);

const MODE_TTL = 15_000;

async function comingSoon(): Promise<boolean> {
  const { data, error } = await admin.from("site_settings").select("coming_soon").single();
  if (error) throw error;
  return data.coming_soon;
}

async function setComingSoon(value: boolean): Promise<void> {
  const { error } = await admin.from("site_settings").update({ coming_soon: value }).eq("id", true);
  if (error) throw error;
}

async function signIn(page: Page, player: Player) {
  await page.goto("/fr/login");
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
}

/** The path a visitor lands on for `path`, in a fresh browser context (no session). */
async function visitorLandsOn(browser: Browser, path: string): Promise<string> {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.goto(path);
    return new URL(page.url()).pathname;
  } finally {
    await context.close();
  }
}

const siteCard = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { level: 2, name: "Site", exact: true }),
  });

test("a super administrator closes the site to the public, still sees it, then opens it again", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  const original = await comingSoon();
  await setComingSoon(false);

  try {
    const chief: Player = await createPlayer({ display_name: uniqueName("Chef coming soon") });
    await addTeamMember(chief.id, "super_admin");
    await signIn(page, chief);

    // Close the site from the Site card, after the confirmation dialog.
    await page.goto("/fr/admin/settings");
    const card = siteCard(page);
    const status = card.getByRole("status", { name: "Mode coming soon" });
    await expect(status).toHaveText("Inactif");
    await card.getByRole("button", { name: "Fermer le site" }).click();
    const closeDialog = page.getByRole("dialog", { name: "Fermer le site au public ?" });
    await closeDialog.getByRole("button", { name: "Fermer le site" }).click();
    await expect(closeDialog).toBeHidden();
    await expect(status).toHaveText("Actif");
    expect(await comingSoon()).toBe(true);

    const historyRow = page
      .getByRole("table", { name: "Historique des paramètres" })
      .getByRole("row")
      .filter({ hasText: "Mode coming soon" })
      .first();
    await expect(historyRow).toContainText("Non");
    await expect(historyRow).toContainText("Oui");

    // A visitor lands on the waiting page, but can still reach the login.
    await expect
      .poll(() => visitorLandsOn(browser, "/fr/boosters"), { timeout: MODE_TTL })
      .toBe("/fr/coming-soon");
    expect(await visitorLandsOn(browser, "/fr/login")).toBe("/fr/login");

    // The super administrator still sees the site, with the reminder banner.
    const banner = page.getByRole("region", { name: "Mode coming soon actif" });
    await expect(async () => {
      await page.goto("/fr/boosters");
      await expect(page).toHaveURL(/\/fr\/boosters$/);
      await expect(banner).toBeVisible();
    }).toPass({ timeout: MODE_TTL });
    await banner.getByRole("link", { name: "Gérer" }).click();
    await expect(page).toHaveURL(/\/fr\/admin\/settings$/);

    // Open it again.
    await siteCard(page).getByRole("button", { name: "Ouvrir le site" }).click();
    const openDialog = page.getByRole("dialog", { name: "Ouvrir le site à tous ?" });
    await openDialog.getByRole("button", { name: "Ouvrir le site" }).click();
    await expect(openDialog).toBeHidden();
    await expect(siteCard(page).getByRole("status", { name: "Mode coming soon" })).toHaveText(
      "Inactif",
    );
    expect(await comingSoon()).toBe(false);
  } finally {
    await setComingSoon(original);
    if (!original) {
      // Works around CYR-146: for up to ~10 s after the mode goes off, the proxy's per-instance
      // cache and the coming-soon page's permanentRedirect can loop (ERR_TOO_MANY_REDIRECTS).
      // Remove this tolerance when CYR-146 is fixed.
      await expect
        .poll(
          async () => {
            try {
              return await visitorLandsOn(browser, "/fr/boosters");
            } catch (error) {
              if (String(error).includes("ERR_TOO_MANY_REDIRECTS")) return "redirect-loop";
              throw error;
            }
          },
          { timeout: 20_000 },
        )
        .toBe("/fr/boosters");
    }
  }
});
