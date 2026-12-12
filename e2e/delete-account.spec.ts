import { expect, test, type Page } from "./fixtures";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  addTeamMember,
  admin,
  cleanup,
  createPlayer,
  withOnlySuperAdmins,
  type Player,
  uniqueName,
} from "../tests/integration/supabase";

test.afterAll(cleanup);

// Smallest valid PNG (1×1 transparent pixel).
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

async function signInEnglish(page: Page, player: Player) {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill(player.email);
  await page.getByLabel("Password").fill(player.password);
  await page.getByRole("button", { name: "Log in" }).click();
  // Longer than the default 5 s: the login redirect is slow when the machine is loaded.
  await expect(page).toHaveURL(/\/en$/, { timeout: 20_000 });
}

async function signInFrench(page: Page, player: Player) {
  await page.goto("/fr/login");
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
}

test("a player deletes their account from the danger zone, is signed out on a confirmation message, and can no longer sign in", async ({
  page,
  context,
}) => {
  const texts = en.AccountDeletion;
  const name = uniqueName("Deleter E2E");
  const player = await createPlayer({ display_name: name });
  const bannerPath = `${player.id}/banner.png`;
  const upload = await player.client.storage
    .from("profile-banners")
    .upload(bannerPath, png, { contentType: "image/png" });
  expect(upload.error).toBeNull();

  await signInEnglish(page, player);
  await page.goto(`/en/players/${player.id}/settings`);
  const zone = page.getByRole("region", { name: texts.title });
  const field = zone.getByRole("textbox");
  const submit = zone.getByRole("button", { name: texts.submit });

  await test.step("the danger zone warns before anything is deleted", async () => {
    await expect(zone).toBeVisible();
    await expect(zone.getByText(texts.warning)).toBeVisible();
  });

  await test.step("the button waits for the confirmation word", async () => {
    await expect(submit).toBeDisabled();
    await field.fill("DELET");
    await expect(submit).toBeDisabled();
    await field.fill("DELETE");
    await expect(submit).toBeEnabled();
  });

  // Holds the Server Action's POST, so the pending state can be looked at.
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/settings", async (route) => {
    if (route.request().method() === "POST" && route.request().headers()["next-action"]) {
      await gate;
    }
    await route.continue();
  });

  try {
    await test.step("while the deletion runs, the button is disabled and says so", async () => {
      await submit.click();
      const pending = zone.getByRole("button", { name: texts.pending });
      await expect(pending).toBeVisible();
      await expect(pending).toBeDisabled();
    });
  } finally {
    release();
  }

  await test.step("the player lands on the home, signed out, with the confirmation message", async () => {
    await expect(page).toHaveURL(/\/en(\?|$)/, { timeout: 20_000 });
    expect(new URL(page.url()).pathname).toBe("/en");
    await expect(page.getByRole("status").filter({ hasText: texts.deletedNotice })).toBeVisible();
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Log in" }).first(),
    ).toBeVisible();
    await expect(page.getByRole("button", { name })).toHaveCount(0);
    const cookies = await context.cookies();
    expect(cookies.filter((cookie) => /^sb-.*-auth-token/.test(cookie.name))).toEqual([]);
  });

  await test.step("the banner file is gone from Storage", async () => {
    const { error } = await admin.storage.from("profile-banners").download(bannerPath);
    expect(error).not.toBeNull();
  });

  await test.step("signing in with the same credentials is refused", async () => {
    await page.goto("/en/login");
    await page.getByLabel("Email").fill(player.email);
    await page.getByLabel("Password").fill(player.password);
    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toBeVisible();
    await expect(page).toHaveURL(/\/en\/login/);
  });
});

test("the only super administrateur is refused with a clear message, and stays signed in on their settings", async ({
  page,
}) => {
  const texts = fr.AccountDeletion;
  const chief = await createPlayer({ display_name: uniqueName("Chef E2E") });
  await addTeamMember(chief.id, "super_admin");

  await withOnlySuperAdmins([chief.id], async () => {
    await signInFrench(page, chief);
    const settings = `/fr/players/${chief.id}/settings`;
    await page.goto(settings);
    const zone = page.getByRole("region", { name: texts.title });

    await zone.getByRole("textbox").fill("SUPPRIMER");
    await zone.getByRole("button", { name: texts.submit }).click();

    await expect(
      zone.getByRole("alert").filter({ hasText: texts.error.last_super_admin }),
    ).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(settings);
    // Only the owner opens their settings: a 200 proves the session is still there.
    const response = await page.goto(settings);
    expect(response?.status()).toBe(200);
  });
});
