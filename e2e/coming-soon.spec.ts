import { expect, test } from "./fixtures";

// The coming-soon page, signed out. A cold `next dev` compiles the route on first visit.
test.beforeEach(() => {
  test.setTimeout(120_000);
});

const locales = [
  {
    locale: "fr",
    contestTitle: "Gagne une carte unique",
    contestPrivacy: "Politique de confidentialité concours",
    legalNotice: "Mentions légales",
    cookies: "Politique cookies",
  },
  {
    locale: "en",
    contestTitle: "Win a unique card",
    contestPrivacy: "Contest privacy policy",
    legalNotice: "Legal notice",
    cookies: "Cookie policy",
  },
];

for (const row of locales) {
  test(`the ${row.locale} contest form links to the contest privacy policy before anything is submitted`, async ({
    page,
  }) => {
    await page.goto(`/${row.locale}/coming-soon`);

    const contest = page.getByRole("region", { name: row.contestTitle });
    await expect(contest.getByRole("textbox")).toBeVisible();
    const link = contest.getByRole("link", { name: row.contestPrivacy, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", `/${row.locale}/legal/contest-privacy`);
  });

  test(`the ${row.locale} coming-soon page links to the legal notice and the cookie policy`, async ({
    page,
  }) => {
    await page.goto(`/${row.locale}/coming-soon`);

    await expect(page.getByRole("link", { name: row.legalNotice, exact: true })).toHaveAttribute(
      "href",
      `/${row.locale}/legal/legal-notice`,
    );
    await expect(page.getByRole("link", { name: row.cookies, exact: true })).toHaveAttribute(
      "href",
      `/${row.locale}/legal/cookies`,
    );
  });
}
