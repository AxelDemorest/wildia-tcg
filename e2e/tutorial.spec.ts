import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "./fixtures";
import { waitForConfirmLink } from "../tests/integration/mailpit";
import { adoptUserByEmail, cleanup, uniqueName } from "../tests/integration/supabase";
import fr from "../messages/fr.json";

test.afterAll(cleanup);

test.beforeEach(() => {
  test.setTimeout(120_000);
});

const tutorial = fr.Tutorial;

async function launchTutorial(page: Page) {
  await page.getByRole("banner").getByRole("button", { name: tutorial.launch }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

test("the header button starts the tutorial, Next moves to the next zone, Skip closes it", async ({
  page,
}) => {
  await page.goto("/fr");
  await launchTutorial(page);

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: tutorial.steps.welcome.title })).toBeVisible();
  await expect(dialog.getByRole("button", { name: tutorial.next })).toBeVisible();

  await dialog.getByRole("button", { name: tutorial.next }).click();
  await expect(page).toHaveURL(/\/fr\/cards$/, { timeout: 20_000 });
  await expect(dialog.getByRole("heading", { name: tutorial.steps.catalog.title })).toBeVisible();

  await dialog.getByRole("button", { name: tutorial.skip }).click();
  await expect(dialog).toHaveCount(0);
});

test("the tutorial starts on its own just after an e-mail sign-up", async ({ page }) => {
  const email = `test-${randomUUID().slice(0, 8)}@example.test`;
  await page.goto("/fr/signup");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Pseudo", { exact: true }).fill(uniqueName("Tutoriel E2E"));
  await page.getByLabel("Mot de passe").fill(randomUUID());
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "S'inscrire" }).click();
  await expect(page.getByRole("status").filter({ hasText: /vérifiez votre boîte/i })).toBeVisible();
  await adoptUserByEmail(email);

  await page.goto(await waitForConfirmLink(email));
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: tutorial.steps.welcome.title }),
  ).toBeVisible();

  // The steps are computed when the player clicks, so the one for the coins is the player's,
  // not the visitor's (the session is read by the browser, after the tutorial has started).
  const dialog = page.getByRole("dialog");
  for (const step of [tutorial.steps.catalog, tutorial.steps.boosters, tutorial.steps.coins]) {
    await dialog.getByRole("button", { name: tutorial.next }).click();
    await expect(dialog.getByRole("heading", { name: step.title })).toBeVisible({
      timeout: 20_000,
    });
  }
  await expect(dialog.getByText(tutorial.steps.coins.body, { exact: true })).toBeVisible();
  await expect(dialog.getByText(tutorial.steps.coins.guestBody, { exact: true })).toHaveCount(0);

  await page.getByRole("dialog").getByRole("button", { name: tutorial.skip }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
