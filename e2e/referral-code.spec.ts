import { expect, test, type Browser, type Page } from "./fixtures";
import fr from "../messages/fr.json";
import {
  admin,
  cleanup,
  createPlayer,
  referralCodeOf,
  type Player,
} from "../tests/integration/supabase";

test.afterAll(cleanup);

/** A French message, read at run time so a missing key fails with its name. */
function frMessage(path: string): string {
  const value = path
    .split(".")
    .reduce<unknown>(
      (node, key) =>
        typeof node === "object" && node !== null
          ? (node as Record<string, unknown>)[key]
          : undefined,
      fr,
    );
  if (typeof value !== "string") throw new Error(`Missing French message ${path}`);
  return value;
}

// The tab is named "Parrainage" (Profile.hub.tabs.referral); the profile nav is Profile.hub.navLabel.
const TAB_NAME = "Parrainage";
const NAV_NAME = "Navigation du profil";

const navOf = (page: Page) => page.getByRole("navigation", { name: NAV_NAME });
const regionOf = (page: Page) => page.getByRole("region", { name: frMessage("Referral.title") });

async function signIn(page: Page, player: Player) {
  await page.goto("/fr/login");
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
}

/** A player with a public profile and the code the service role reads for them. */
async function createPublicHolder(): Promise<{ player: Player; code: string }> {
  const player = await createPlayer();
  const { error } = await admin.from("profiles").update({ is_public: true }).eq("id", player.id);
  if (error) throw error;
  const code = await referralCodeOf(player.id);
  if (!code) throw new Error("The new account has no Code de parrainage");
  return { player, code };
}

test("the holder opens their Parrainage tab from the profile nav and sees exactly their code", async ({
  page,
}) => {
  const { player, code } = await createPublicHolder();
  await signIn(page, player);

  await page.goto(`/fr/players/${player.id}/collection`, { timeout: 60_000 });
  await navOf(page).getByRole("link", { name: TAB_NAME }).click();

  await expect(page).toHaveURL(new RegExp(`/fr/players/${player.id}/referral$`), {
    timeout: 30_000,
  });
  await expect(regionOf(page).getByText(code, { exact: true })).toBeVisible();
});

test("the holder reads the advantage and copies the code with one button, no link", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const { player, code } = await createPublicHolder();
  await signIn(page, player);

  await page.goto(`/fr/players/${player.id}/referral`, { timeout: 60_000 });
  const region = regionOf(page);
  await expect(region.getByText(frMessage("Referral.advantage"))).toBeVisible();
  await expect(region.getByRole("button")).toHaveCount(1);
  await expect(region.getByRole("link")).toHaveCount(0);

  await region.getByRole("button", { name: frMessage("Referral.copy") }).click();

  await expect(region.getByRole("status")).toHaveText(frMessage("Referral.copied"));
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
});

test("when the clipboard refuses, the holder is told so, the copy is not announced and the code stays displayed", async ({
  page,
}) => {
  const { player, code } = await createPublicHolder();
  await signIn(page, player);
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      configurable: true,
      value: () => Promise.reject(new Error("refused")),
    });
  });

  await page.goto(`/fr/players/${player.id}/referral`, { timeout: 60_000 });
  const region = regionOf(page);
  await region.getByRole("button", { name: frMessage("Referral.copy") }).click();

  await expect(region.getByRole("alert")).toHaveText(frMessage("Referral.copyFailed"));
  await expect(region.getByText(frMessage("Referral.copied"))).toHaveCount(0);
  await expect(region.getByText(code, { exact: true })).toBeVisible();
});

async function signedInContext(browser: Browser, player: Player) {
  const context = await browser.newContext({ locale: "fr-FR" });
  const page = await context.newPage();
  await signIn(page, player);
  return { context, page };
}

test("on a public profile, neither a visitor nor another player sees the Parrainage tab, the code, or the referral page", async ({
  page: visitorPage,
  browser,
}) => {
  const { player: holder, code } = await createPublicHolder();
  const stranger = await createPlayer();
  const { context: strangerContext, page: strangerPage } = await signedInContext(browser, stranger);

  try {
    for (const [who, page] of [
      ["a visitor", visitorPage],
      ["another player", strangerPage],
    ] as const) {
      await test.step(`${who} sees no tab, no region and no code on the public profile`, async () => {
        await page.goto(`/fr/players/${holder.id}/collection`, { timeout: 60_000 });
        await expect(navOf(page)).toBeVisible();
        await expect(navOf(page).getByRole("link", { name: "Collection" })).toBeVisible();
        await expect(navOf(page).getByRole("link", { name: TAB_NAME })).toHaveCount(0);
        await expect(regionOf(page)).toHaveCount(0);

        for (const tab of ["collection", "showcase", "stats"]) {
          const url = `/fr/players/${holder.id}/${tab}`;
          const html = await page.request.get(url);
          expect(await html.text()).not.toContain(code);
          const flight = await page.request.get(url, { headers: { RSC: "1" } });
          expect(await flight.text()).not.toContain(code);
        }
      });

      await test.step(`${who} gets the 404 page on the referral page`, async () => {
        const response = await page.goto(`/fr/players/${holder.id}/referral`);
        expect(response?.status()).toBe(404);
        await expect(
          page.getByRole("heading", { level: 1, name: "Cette page s’est fait la malle." }),
        ).toBeVisible();
        await expect(page.getByText(code)).toHaveCount(0);
      });
    }
  } finally {
    await strangerContext.close();
  }
});
