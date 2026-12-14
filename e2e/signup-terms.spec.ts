import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "./fixtures";
import { waitForConfirmLink } from "../tests/integration/mailpit";
import {
  acceptedVersionOf,
  adoptUserByEmail,
  cleanup,
  uniqueName,
} from "../tests/integration/supabase";
import { CURRENT_LEGAL_VERSION } from "../lib/legal/legal-version";
import fr from "../messages/fr.json";

test.afterAll(cleanup);

// A cold `next dev` compiles the routes on first visit.
test.beforeEach(() => {
  test.setTimeout(120_000);
});

// The route announcer of Next is an empty role="alert": only the visible ones count.
const alertOf = (page: Page) => page.getByRole("alert").filter({ hasText: /\S/ });

const locales = [
  {
    locale: "fr",
    terms: "CGU",
    privacy: "politique de confidentialité",
    title: "Conditions générales d’utilisation",
    boxName: "J’accepte les CGU et la politique de confidentialité",
    ageLine: "Le jeu est destiné aux 16 ans et plus.",
  },
  {
    locale: "en",
    terms: "Terms of use",
    privacy: "Privacy policy",
    title: "Terms of use",
    boxName: "I accept the Terms of use and the Privacy policy",
    ageLine: "The game is intended for people aged 16 and over.",
  },
];

for (const { locale, terms, privacy, title, boxName, ageLine } of locales) {
  test(`the ${locale} sign-up box is named without the age, and the age comes as a plain information line`, async ({
    page,
  }) => {
    await page.goto(`/${locale}/signup`);

    // Exact: the name must not carry the age.
    await expect(page.getByRole("checkbox", { name: boxName, exact: true })).toBeVisible();
    await expect(page.getByText(ageLine, { exact: true })).toBeVisible();
  });

  test(`the ${locale} sign-up box links to the CGU and the privacy policy of its locale, and the CGU link opens the page`, async ({
    page,
    context,
  }) => {
    await page.goto(`/${locale}/signup`);
    const box = page.getByRole("checkbox");
    const label = page.locator("label").filter({ has: box });

    const termsLink = label.getByRole("link", { name: terms });
    const privacyLink = label.getByRole("link", { name: privacy });
    await expect(termsLink).toHaveAttribute("href", `/${locale}/legal/terms`);
    await expect(privacyLink).toHaveAttribute("href", `/${locale}/legal/privacy`);

    const opened = context.waitForEvent("page");
    await termsLink.click();
    const tab = await opened;
    await tab.waitForLoadState();
    expect(new URL(tab.url()).pathname).toBe(`/${locale}/legal/terms`);
    await expect(tab.getByRole("heading", { level: 1 })).toHaveText(title);
  });
}

test("the sign-up form refuses to submit without the box, and once ticked it signs up, confirms and records the version without the acceptance screen", async ({
  page,
}) => {
  const email = `test-${randomUUID().slice(0, 8)}@example.test`;
  await page.goto("/fr/signup");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Pseudo", { exact: true }).fill(uniqueName("Testeur CGU"));
  await page.getByLabel("Mot de passe").fill(randomUUID());
  const box = page.getByRole("checkbox");

  await test.step("without the box, the button looks unavailable and says why only once clicked", async () => {
    const submit = page.getByRole("button", { name: "S'inscrire" });
    await expect(submit).toHaveAttribute("aria-disabled", "true");
    await expect(page.getByText("Cochez la case pour continuer.")).toHaveCount(0);

    // Still clickable on purpose: the click is what brings the line.
    await submit.click({ force: true });
    await expect(page.getByText("Cochez la case pour continuer.")).toBeVisible();
    await expect(box).toBeFocused();
    await expect(page.getByRole("status").filter({ hasText: /vérifiez votre boîte/i })).toHaveCount(
      0,
    );
  });

  await test.step("with the box, the sign-up asks to check the inbox", async () => {
    await box.check();
    await expect(page.getByText("Cochez la case pour continuer.")).toBeHidden();
    await page.getByRole("button", { name: "S'inscrire" }).click();

    await expect(
      page.getByRole("status").filter({ hasText: /vérifiez votre boîte/i }),
    ).toBeVisible();
  });
  const userId = await adoptUserByEmail(email);

  await test.step("the mail's link lands on the home, signed in, with no acceptance screen", async () => {
    await page.goto(await waitForConfirmLink(email));
    await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
    // Only the owner opens their settings: a 200 proves the session.
    const settings = await page.goto(`/fr/players/${userId}/settings`);
    expect(settings?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe(`/fr/players/${userId}/settings`);
  });

  expect(await acceptedVersionOf(userId)).toBe(CURRENT_LEGAL_VERSION);
});

test("a forged sign-up without the box gets the server's refusal and creates no account", async ({
  page,
}) => {
  const email = `test-${randomUUID().slice(0, 8)}@example.test`;
  await page.goto("/fr/signup");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Pseudo", { exact: true }).fill(uniqueName("Testeur CGU"));
  await page.getByLabel("Mot de passe").fill(randomUUID());
  // The browser's own check is out of the way: only the server stands.
  await page.getByRole("checkbox").evaluate((input: HTMLInputElement) => {
    input.removeAttribute("required");
  });

  await page.getByRole("button", { name: "S'inscrire" }).click({ force: true });

  const texts = (fr as unknown as { Auth: { errorTermsRequired: string } }).Auth;
  await expect(alertOf(page)).toHaveText(texts.errorTermsRequired);
  await expect(page.getByRole("status").filter({ hasText: /vérifiez votre boîte/i })).toHaveCount(
    0,
  );
  await expect(adoptUserByEmail(email)).rejects.toThrow(/Aucun compte/);
});
