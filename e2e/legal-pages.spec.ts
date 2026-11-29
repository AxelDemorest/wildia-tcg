import { expect, test } from "./fixtures";
import { PUBLISHER } from "../lib/legal/publisher";

// Static legal pages, signed out. The reference page is the cookie policy.
// A cold `next dev` compiles the routes on first visit.
test.beforeEach(() => {
  test.setTimeout(120_000);
});

const pages = [
  {
    locale: "French",
    path: "/fr/legal/cookies",
    title: "Politique cookies",
    effective: "En vigueur au 1 décembre 2026",
    firstH2: "Qu’est-ce qu’un cookie ?",
  },
  {
    locale: "English",
    path: "/en/legal/cookies",
    title: "Cookie policy",
    effective: "Effective December 1, 2026",
    firstH2: "What is a cookie?",
  },
];

for (const legal of pages) {
  test(`the ${legal.locale} cookie policy shows its title, its effective date under it and the body`, async ({
    page,
  }) => {
    const response = await page.goto(legal.path);
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle(new RegExp(legal.title));
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toHaveText(legal.title);

    const date = page.getByText(legal.effective);
    await expect(date).toBeVisible();
    const firstH2 = page.getByRole("heading", { level: 2 }).first();
    await expect(firstH2).toHaveText(legal.firstH2);

    const h1Box = await h1.boundingBox();
    const dateBox = await date.boundingBox();
    const h2Box = await firstH2.boundingBox();
    expect(h1Box && dateBox && h2Box).toBeTruthy();
    expect(dateBox!.y).toBeGreaterThanOrEqual(h1Box!.y + h1Box!.height);
    expect(h2Box!.y).toBeGreaterThanOrEqual(dateBox!.y + dateBox!.height);
  });
}

test("the French cookie policy has a footer, the publisher e-mail in the body and no translation note", async ({
  page,
}) => {
  await page.goto("/fr/legal/cookies");

  await expect(page.getByRole("navigation", { name: "Pied de page" })).toBeVisible();
  await expect(page.getByRole("main").getByText(PUBLISHER.rgpdEmail).first()).toBeVisible();
  await expect(page.getByRole("note")).toHaveCount(0);
});

test("the English cookie policy has a note above the body saying the French version is binding", async ({
  page,
}) => {
  await page.goto("/en/legal/cookies");

  const note = page.getByRole("note");
  await expect(note).toBeVisible();
  await expect(note).toContainText("French version is legally binding");
  const noteBox = await note.boundingBox();
  const h2Box = await page.getByRole("heading", { level: 2 }).first().boundingBox();
  expect(noteBox && h2Box).toBeTruthy();
  expect(h2Box!.y).toBeGreaterThanOrEqual(noteBox!.y + noteBox!.height);
});

const contestPrivacyPages = [
  {
    locale: "French",
    path: "/fr/legal/contest-privacy",
    title: "Politique de confidentialité concours",
    headings: [
      "Qui traite votre adresse e-mail",
      "Ce que nous collectons",
      "Pourquoi",
      "Combien de temps",
      "Qui y a accès",
      "Concours et compte joueur",
      "Vos droits",
    ],
  },
  {
    locale: "English",
    path: "/en/legal/contest-privacy",
    title: "Contest privacy policy",
    headings: [
      "Who processes your email address",
      "What we collect",
      "Why",
      "How long",
      "Who has access",
      "Contest and player account",
      "Your rights",
    ],
  },
];

for (const legal of contestPrivacyPages) {
  test(`the ${legal.locale} contest privacy policy lists its sections and the publisher e-mail`, async ({
    page,
  }) => {
    const response = await page.goto(legal.path);
    expect(response?.status()).toBe(200);

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(legal.title);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 2 })).toHaveText(legal.headings);
    await expect(main.getByText(PUBLISHER.rgpdEmail).first()).toBeVisible();
  });
}

const legalNoticePages = [
  { locale: "French", path: "/fr/legal/legal-notice", title: "Mentions légales" },
  { locale: "English", path: "/en/legal/legal-notice", title: "Legal notice" },
];

for (const legal of legalNoticePages) {
  test(`the ${legal.locale} legal notice shows every publisher detail`, async ({ page }) => {
    const response = await page.goto(legal.path);
    expect(response?.status()).toBe(200);

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(legal.title);
    const main = page.getByRole("main");
    const values = [
      PUBLISHER.name,
      PUBLISHER.legalForm,
      PUBLISHER.address,
      PUBLISHER.siret,
      PUBLISHER.publicationDirector,
      PUBLISHER.contactEmail,
      PUBLISHER.phone,
      PUBLISHER.host,
    ];
    for (const value of values) {
      await expect(main.getByText(value).first()).toBeVisible();
    }
  });
}

test("an unknown legal slug, even an Object prototype key, answers 404 with the not-found page", async ({
  page,
}) => {
  const response = await page.goto("/fr/legal/constructor");

  expect(response?.status()).toBe(404);
  await expect(page.getByText("This page could not be found.")).toBeVisible();
});
