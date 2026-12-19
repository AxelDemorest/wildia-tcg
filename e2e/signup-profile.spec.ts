import { randomUUID } from "node:crypto";
import { expect, test } from "./fixtures";
import { waitForConfirmLink } from "../tests/integration/mailpit";
import { admin, adoptUserByEmail, cleanup, uniqueName } from "../tests/integration/supabase";

test.afterAll(cleanup);

test("a visitor signs up with a pseudo, confirms the e-mail, fills their public profile and sees it on their player page", async ({
  page,
}) => {
  const email = `test-${randomUUID().slice(0, 8)}@example.test`;
  const password = randomUUID();
  const pseudo = uniqueName("Testeur E2E");

  await test.step("sign up", async () => {
    await page.goto("/fr/signup");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Pseudo", { exact: true }).fill(pseudo);
    await page.getByLabel("Mot de passe").fill(password);
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "S'inscrire" }).click();

    await expect(
      page.getByRole("status").filter({ hasText: /vérifiez votre boîte/i }),
    ).toBeVisible();
  });
  const userId = await adoptUserByEmail(email);

  await test.step("open the link of the confirmation mail", async () => {
    await page.goto(await waitForConfirmLink(email));
    await expect(page).toHaveURL(/\/fr$/);
    const skip = page.getByRole("dialog").getByRole("button", { name: "Passer" });
    await expect(skip).toBeVisible({ timeout: 20_000 });
    await skip.click();
  });

  await test.step("fill the public profile", async () => {
    await page.goto(`/fr/players/${userId}/settings`);
    await expect(page).toHaveURL(new RegExp(`/fr/players/${userId}/settings`));

    // The pseudo chosen at the sign-up is already there.
    await expect(page.getByLabel("Pseudo affiché")).toHaveValue(pseudo);
    await page.getByLabel("Bio").fill("Fan de loutres et de pandas.");
    await page.getByLabel("Profil visible par tous").check();
    await page.getByRole("button", { name: "Enregistrer" }).click();

    await expect(page.getByText("Profil enregistré.")).toBeVisible();
  });

  await test.step("see it on the player page, signed out", async () => {
    await page.context().clearCookies();
    await page.goto(`/fr/players/${userId}`);

    await expect(page.getByText(pseudo).first()).toBeVisible();
    await expect(page.getByText("Fan de loutres et de pandas.")).toBeVisible();
  });
  await test.step("open their public collection while signed out", async () => {
    await page.goto(`/fr/players/${userId}/collection`);
    await expect(page.getByText(`Classeur de ${pseudo}`)).toBeVisible();
  });
});

test("signing up in English asks to check the inbox and stores the English locale", async ({
  page,
}) => {
  const email = `test-${randomUUID().slice(0, 8)}@example.test`;

  await page.goto("/en/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Display name", { exact: true }).fill(uniqueName("Tester E2E"));
  await page.getByLabel("Password").fill(randomUUID());
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Sign up" }).click();

  await expect(page.getByRole("status").filter({ hasText: /check your inbox/i })).toBeVisible();
  // The profile exists from the sign-up, before any click.
  const userId = await adoptUserByEmail(email);
  const { data, error } = await admin.from("profiles").select("locale").eq("id", userId).single();
  expect(error).toBeNull();
  expect(data?.locale).toBe("en");
});

test("an e-mail signup started with a returnTo has no session until the link, which lands on that page", async ({
  page,
}) => {
  const email = `test-${randomUUID().slice(0, 8)}@example.test`;

  await page.goto("/fr/signup?returnTo=%2Ffr%2Fboosters");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Pseudo", { exact: true }).fill(uniqueName("Testeur E2E"));
  await page.getByLabel("Mot de passe").fill(randomUUID());
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "S'inscrire" }).click();

  await expect(page.getByRole("status").filter({ hasText: /vérifiez votre boîte/i })).toBeVisible();
  const userId = await adoptUserByEmail(email);

  // Only the owner opens their settings: a 404 means no session before the click.
  const before = await page.goto(`/fr/players/${userId}/settings`);
  expect(before?.status()).toBe(404);

  await page.goto(await waitForConfirmLink(email));
  await expect(page).toHaveURL(/\/fr\/boosters$/, { timeout: 20_000 });
  const after = await page.goto(`/fr/players/${userId}/settings`);
  expect(after?.status()).toBe(200);
});

test("an e-mail signup whose hidden returnTo is forged lands on the home after the link, signed in", async ({
  page,
}) => {
  const email = `test-${randomUUID().slice(0, 8)}@example.test`;

  await page.goto("/fr/signup?returnTo=%2Ffr%2Fboosters");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Pseudo", { exact: true }).fill(uniqueName("Testeur E2E"));
  await page.getByLabel("Mot de passe").fill(randomUUID());
  // Ticking the box re-renders the form, which would put the hidden field back: forge it last.
  await page.getByRole("checkbox").check();
  // The e-mail form is the one holding the password field.
  const emailForm = page.locator("form").filter({ has: page.getByLabel("Mot de passe") });
  await emailForm
    .locator('input[name="returnTo"]')
    .evaluate((input: HTMLInputElement) => (input.value = "//evil.com"), undefined, {
      timeout: 5_000,
    });
  await page.getByRole("button", { name: "S'inscrire" }).click();

  await expect(page.getByRole("status").filter({ hasText: /vérifiez votre boîte/i })).toBeVisible();
  const userId = await adoptUserByEmail(email);

  await page.goto(await waitForConfirmLink(email));
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
  // Only the owner opens their settings: a 200 proves the session.
  const response = await page.goto(`/fr/players/${userId}/settings`);
  expect(response?.status()).toBe(200);
});
