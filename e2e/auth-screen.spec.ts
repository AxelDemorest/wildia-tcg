import { expect, test, type Page } from "./fixtures";
import { cleanup, createPlayer } from "../tests/integration/supabase";

test.afterAll(cleanup);

const screens = [
  {
    name: "login in French",
    path: "/fr/login?returnTo=%2Ffr%2Fboosters",
    heading: "Connexion",
    submit: "Se connecter",
    google: "Continuer avec Google",
    discord: "Continuer avec Discord",
    separator: "ou",
    email: "E-mail",
    password: "Mot de passe",
    crossPath: "/fr/signup",
    crossReturnTo: "/fr/boosters",
    crossText: /Créer un compte/,
    crossSentence: /Pas encore de compte\s*\?/,
    // The Code de parrainage is asked at sign-up only.
    referral: null,
  },
  {
    name: "signup in English",
    path: "/en/signup?returnTo=%2Fen%2Fboosters",
    heading: "Sign up",
    submit: "Sign up",
    google: "Continue with Google",
    discord: "Continue with Discord",
    separator: "or",
    email: "Email",
    password: "Password",
    crossPath: "/en/login",
    crossReturnTo: "/en/boosters",
    crossText: /Log in/,
    crossSentence: /Already have an account\s*\?/,
    referral: /Referral code/,
  },
];

for (const screen of screens) {
  test(`the ${screen.name} shows both providers, the separator, the e-mail form and the link to the other page`, async ({
    page,
    baseURL,
  }) => {
    await page.goto(screen.path);
    const main = page.getByRole("main");

    await expect(main.getByRole("heading", { name: screen.heading, exact: true })).toBeVisible();
    await expect(main.getByRole("button", { name: screen.submit })).toBeVisible();

    // The accessible name is the label alone: the brand icon is hidden from it.
    for (const label of [screen.google, screen.discord]) {
      const button = main.getByRole("button", { name: label, exact: true });
      await expect(button).toBeVisible();
      await expect(button.locator("svg")).toHaveCount(1);
      await expect(button.locator("svg")).toHaveAttribute("aria-hidden", "true");
    }

    // OAuth on top, then the separator, then the e-mail form.
    const lastOAuth = await main
      .getByRole("button", { name: screen.discord, exact: true })
      .boundingBox();
    const separator = await main.getByText(screen.separator, { exact: true }).boundingBox();
    const emailField = await main.getByLabel(screen.email).boundingBox();
    expect(lastOAuth && separator && emailField).toBeTruthy();
    expect(separator!.y).toBeGreaterThanOrEqual(lastOAuth!.y + lastOAuth!.height);
    expect(emailField!.y).toBeGreaterThanOrEqual(separator!.y + separator!.height);
    await expect(main.getByLabel(screen.password)).toBeVisible();

    // The Code de parrainage field is on the signup only: it applies to both ways of signing up.
    // On a wide screen it sits to the right of the e-mail form, in a column of the same width;
    // on a narrow one, above the form. The OAuth buttons span the card.
    if (screen.referral === null) {
      await expect(main.getByLabel(/Code de parrainage|Referral code/)).toHaveCount(0);
    } else {
      const referralField = main.getByLabel(screen.referral);
      await expect(referralField).toBeVisible();
      await expect(referralField).toHaveAttribute("maxlength", "8");
      await expect(referralField).not.toHaveAttribute("required", "");
      const referralBox = await referralField.boundingBox();
      const emailBox = await main.getByLabel(screen.email).boundingBox();
      const firstOAuth = await main
        .getByRole("button", { name: screen.google, exact: true })
        .boundingBox();
      expect(referralBox && emailBox && firstOAuth).toBeTruthy();
      const besideForm = referralBox!.x >= emailBox!.x + emailBox!.width;
      const aboveForm = referralBox!.y + referralBox!.height <= emailBox!.y;
      expect(besideForm || aboveForm).toBe(true);
      if (besideForm) {
        expect(Math.abs(referralBox!.width - emailBox!.width)).toBeLessThan(2);
        expect(firstOAuth!.width).toBeGreaterThan(emailBox!.width);
        const submitBox = await main.getByRole("button", { name: screen.submit }).boundingBox();
        const termsBox = await main.getByRole("checkbox").boundingBox();
        const crossBox = await main.getByText(screen.crossSentence).boundingBox();
        expect(submitBox && termsBox && crossBox).toBeTruthy();
        expect(Math.abs(submitBox!.width - firstOAuth!.width)).toBeLessThan(2);
        expect(termsBox!.x).toBeLessThan(emailBox!.x + 4);
        expect(
          Math.abs(crossBox!.x + crossBox!.width / 2 - (submitBox!.x + submitBox!.width / 2)),
        ).toBeLessThan(8);
      }
    }

    // The cross link goes to the other page and keeps the page to come back to.
    await expect(main.getByText(screen.crossSentence)).toBeVisible();
    const link = main.getByRole("link", { name: screen.crossText });
    await expect(link).toHaveCount(1);
    const href = new URL((await link.getAttribute("href"))!, baseURL);
    expect(href.pathname).toBe(screen.crossPath);
    expect(href.searchParams.get("returnTo")).toBe(screen.crossReturnTo);
  });
}

async function signInAsPlayer(page: Page) {
  const player = await createPlayer();
  await page.goto("/fr/login");
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
}

test("a signed-in visitor opening the signup with a returnTo is sent to that page", async ({
  page,
}) => {
  await signInAsPlayer(page);

  await page.goto("/fr/signup?returnTo=%2Ffr%2Fboosters");

  await expect(page).toHaveURL(/\/fr\/boosters$/, { timeout: 20_000 });
});

test("a signed-in visitor opening the signup with a forged returnTo lands on the home", async ({
  page,
}) => {
  await signInAsPlayer(page);

  await page.goto("/fr/signup?returnTo=%2F%2Fevil.com");

  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
});
