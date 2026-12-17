import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "./fixtures";
import {
  addTeamMember,
  admin,
  cleanup,
  createBooster,
  createCatalogCard,
  createPlayer,
  giveCoins,
  setShopSlot,
  uniqueName,
  waitForShopWindowMargin,
  type Player,
} from "../tests/integration/supabase";

test.afterAll(cleanup);

// The error of a form is a paragraph with role="alert". Next's route announcer is a role="alert"
// too and repeats the page title (a pseudo, on the settings page): it is not an error message.
const alertOf = (page: Page) => page.locator("form p[role='alert']");

// The global banner that invites a signed-in player without a pseudo to choose one: a region
// (aria-label = Profile.pseudoBanner.title) of the site layout, with a link to the player's settings.
const banner = (page: Page) => page.getByRole("region", { name: "Choisissez un pseudo" });
const bannerLink = (page: Page) => banner(page).getByRole("link", { name: "Choisir mon pseudo" });

async function signIn(page: Page, player: Player) {
  await page.goto("/fr/login");
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
}

async function displayNameOf(id: string): Promise<string | null> {
  const { data, error } = await admin.from("profiles").select("display_name").eq("id", id).single();
  if (error) throw error;
  return data.display_name;
}

async function submitSignUp(page: Page, pseudo: string, referralCode?: string) {
  const email = `test-${randomUUID().slice(0, 8)}@example.test`;
  await page.goto("/fr/signup");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Pseudo", { exact: true }).fill(pseudo);
  await page.getByLabel("Mot de passe").fill(randomUUID());
  if (referralCode !== undefined) await page.getByLabel(/Code de parrainage/).fill(referralCode);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "S'inscrire" }).click();
  return email;
}

test("the sign-up asks for a required pseudo, the login does not", async ({ page }) => {
  await page.goto("/fr/signup");
  const field = page.getByLabel("Pseudo", { exact: true });
  await expect(field).toBeVisible();
  await expect(field).toHaveAttribute("required", "");
  await expect(field).toHaveAttribute("maxlength", "40");

  await page.goto("/fr/login");
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
  await expect(page.getByLabel("Pseudo", { exact: true })).toHaveCount(0);
});

test("a pseudo already taken, in another case, is refused at the sign-up with a message that says so", async ({
  page,
}) => {
  const pseudo = uniqueName("Ada E2E");
  const holder = await createPlayer({ display_name: pseudo });

  await submitSignUp(page, pseudo.toUpperCase());

  await expect(alertOf(page)).toContainText(/déjà pris/i);
  await expect(page.getByRole("status").filter({ hasText: /vérifiez votre boîte/i })).toHaveCount(
    0,
  );
  expect(await displayNameOf(holder.id)).toBe(pseudo);
});

test("after a « déjà pris » error the sign-up form keeps the e-mail, the pseudo and the Code de parrainage as typed, and empties the password", async ({
  page,
}) => {
  const pseudo = uniqueName("Ada E2E");
  await createPlayer({ display_name: pseudo });
  const typedPseudo = pseudo.toUpperCase();

  const email = await submitSignUp(page, typedPseudo, "ABCD2345");

  await expect(alertOf(page)).toContainText(/déjà pris/i);
  await expect(page.getByLabel("E-mail")).toHaveValue(email);
  await expect(page.getByLabel(/Code de parrainage/)).toHaveValue("ABCD2345");
  await expect(page.getByLabel("Pseudo", { exact: true })).toHaveValue(typedPseudo);
  // The password is never sent back to the page.
  await expect(page.getByLabel("Mot de passe")).toHaveValue("");
});

test("a reserved pseudo, or one that is blank, is refused at the sign-up with its own message", async ({
  page,
}) => {
  await submitSignUp(page, "joueur");
  await expect(alertOf(page)).toContainText(/réservé/i);

  await submitSignUp(page, "   ");
  await expect(alertOf(page)).toContainText(/1 à 40 caractères/i);
});

test("a player cannot take the pseudo of another in their settings, in another case, and keeps theirs", async ({
  page,
}) => {
  const pseudo = uniqueName("Ada E2E");
  await createPlayer({ display_name: pseudo });
  const player = await createPlayer();
  await signIn(page, player);

  await page.goto(`/fr/players/${player.id}/settings`);
  await page.getByLabel("Pseudo affiché").fill(pseudo.toUpperCase());
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(alertOf(page)).toContainText(/déjà pris/i);
  await expect(page.getByText("Profil enregistré.")).toHaveCount(0);
  expect(await displayNameOf(player.id)).toBeNull();
});

test("a player cannot choose the reserved pseudo Joueur or Player in their settings", async ({
  page,
}) => {
  const player = await createPlayer();
  await signIn(page, player);
  await page.goto(`/fr/players/${player.id}/settings`);

  for (const reserved of ["joueur", " PLAYER "]) {
    await page.getByLabel("Pseudo affiché").fill(reserved);
    await page.getByRole("button", { name: "Enregistrer" }).click();

    await expect(alertOf(page)).toContainText(/réservé/i);
  }
  expect(await displayNameOf(player.id)).toBeNull();
});

test("a signed-in player without a pseudo is called Joueur everywhere and gets the banner on every page, until they choose one", async ({
  page,
}) => {
  const player = await createPlayer();
  const local = player.email.split("@")[0];
  await signIn(page, player);

  await test.step("the header and the hub call them Joueur, never the e-mail's name part", async () => {
    await expect(page.getByRole("button", { name: "Joueur", exact: true })).toBeVisible();
    await page.goto(`/fr/players/${player.id}/collection`);
    await expect(
      page.getByRole("heading", { level: 1, name: "Joueur", exact: true }),
    ).toBeVisible();
    await expect(page.getByText(local)).toHaveCount(0);
  });

  await test.step("the banner is on the home and on another page, with a link to their settings", async () => {
    for (const path of ["/fr", "/fr/boosters"]) {
      await page.goto(path);
      await expect(banner(page)).toBeVisible();
      await expect(bannerLink(page)).toHaveAttribute("href", `/fr/players/${player.id}/settings`);
    }
  });

  await test.step("the banner's link opens the settings, where choosing a pseudo makes the banner go", async () => {
    await bannerLink(page).click();
    await expect(page).toHaveURL(new RegExp(`/fr/players/${player.id}/settings$`));

    const pseudo = uniqueName("Choisi E2E");
    await page.getByLabel("Pseudo affiché").fill(pseudo);
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Profil enregistré.")).toBeVisible();
    expect(await displayNameOf(player.id)).toBe(pseudo);

    await expect(banner(page)).toHaveCount(0);
    for (const path of ["/fr", "/fr/boosters"]) {
      await page.goto(path);
      await expect(page.getByRole("button", { name: pseudo, exact: true })).toBeVisible();
      await expect(banner(page)).toHaveCount(0);
    }
  });
});

test("a player who has a pseudo cannot empty it in their settings, and keeps it", async ({
  page,
}) => {
  const pseudo = uniqueName("Vide E2E");
  const player = await createPlayer({ display_name: pseudo });
  await signIn(page, player);
  await expect(banner(page)).toHaveCount(0);

  await page.goto(`/fr/players/${player.id}/settings`);
  await page.getByLabel("Pseudo affiché").fill("");
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(alertOf(page)).toContainText(/ne peut pas être vide/i);
  await expect(page.getByText("Profil enregistré.")).toHaveCount(0);
  expect(await displayNameOf(player.id)).toBe(pseudo);
  await page.goto("/fr");
  await expect(page.getByRole("button", { name: pseudo, exact: true })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
});

test("a player without a pseudo saves their bio with the pseudo field left empty, and stays Joueur with the banner", async ({
  page,
}) => {
  const player = await createPlayer();
  await signIn(page, player);

  await page.goto(`/fr/players/${player.id}/settings`);
  await page.getByLabel("Pseudo affiché").fill("");
  await page.getByLabel("Bio").fill("Fan de loutres");
  await page.getByRole("button", { name: "Enregistrer" }).click();

  await expect(page.getByText("Profil enregistré.")).toBeVisible();
  expect(await displayNameOf(player.id)).toBeNull();
  await page.goto("/fr");
  await expect(page.getByRole("button", { name: "Joueur", exact: true })).toBeVisible();
  await expect(banner(page)).toBeVisible();
});

test("a visitor and a player with a pseudo see no banner", async ({ page }) => {
  await page.goto("/fr");
  await expect(page.getByRole("link", { name: "Connexion", exact: true }).first()).toBeVisible();
  await expect(banner(page)).toHaveCount(0);

  const pseudo = uniqueName("Nomme E2E");
  const player = await createPlayer({ display_name: pseudo });
  await signIn(page, player);
  await expect(page.getByRole("button", { name: pseudo, exact: true })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
  await page.goto("/fr/boosters");
  await expect(banner(page)).toHaveCount(0);
});

test("a team member without a pseudo gets the generic member name in the admin sidebar, never their e-mail's name part", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const member = await createPlayer();
  await addTeamMember(member.id, "viewer");
  await signIn(page, member);

  await page.goto("/fr/admin");

  const nav = page.getByRole("navigation", { name: "Espace administration" });
  await expect(nav.getByText("Membre équipe", { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(nav.getByText(member.email.split("@")[0])).toHaveCount(0);
});

test("the pseudo banner stays hidden while the full-screen opening is shown", async ({ page }) => {
  test.setTimeout(120_000);
  await waitForShopWindowMargin(30);
  await createCatalogCard("common", uniqueName("Carte E2E"));
  const player = await createPlayer();
  await giveCoins(player.id, 1000);
  const boosterId = await createBooster({ common: 1 }, 100, true, 3, 0);
  const { data: offer, error: offerError } = await player.client.rpc("get_booster_shop_offer");
  if (offerError) throw offerError;
  const windowIndex = Number(offer.window_index);
  await setShopSlot(player.id, windowIndex, 0, boosterId);
  await signIn(page, player);
  await page.goto("/fr/boosters");
  await expect(banner(page)).toBeVisible();

  // The ceremony only opens from the shop (a direct link goes back to it): open the emplacement.
  await page.getByRole("button", { name: /^Ouvrir .*emplacement 1$/ }).click();
  await expect(page).toHaveURL(/\/fr\/boosters\/opening\/[0-9a-f-]{36}$/, { timeout: 20_000 });

  await expect(page.locator("[data-opening-screen]")).toBeVisible();
  // Still in the page, but hidden by the CSS rule of the opening screen.
  await expect(page.locator("[data-pseudo-banner]")).toHaveCount(1);
  await expect(page.locator("[data-pseudo-banner]")).toBeHidden();
});
