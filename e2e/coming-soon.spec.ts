import { randomUUID } from "node:crypto";
import { admin } from "../tests/integration/supabase";
import { expect, test } from "./fixtures";

// The coming-soon page, signed out. A cold `next dev` compiles the route on first visit.
test.beforeEach(() => {
  test.setTimeout(120_000);
});

const locales = [
  {
    locale: "fr",
    contestTitle: "Concours d'ouverture",
    contestPrivacy: "Politique de confidentialité concours",
    legalNotice: "Mentions légales",
    cookies: "Politique cookies",
  },
  {
    locale: "en",
    contestTitle: "Launch contest",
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

test("a visitor enters once per connection and sees the confirmation", async ({ page }) => {
  const email = `contest-${randomUUID()}@example.test`;
  const other = `contest-${randomUUID()}@example.test`;

  try {
    await page.goto("/fr/coming-soon");
    const contest = page.getByRole("region", { name: "Concours d'ouverture" });
    await contest.getByRole("textbox", { name: "Ton adresse e-mail" }).fill(email);
    await contest.getByRole("button", { name: "Je participe" }).click();
    await expect(contest.getByRole("status")).toHaveText("C’est noté, bonne chance !", {
      timeout: 20_000,
    });

    await page.reload();
    const again = page.getByRole("region", { name: "Concours d'ouverture" });
    await again.getByRole("textbox", { name: "Ton adresse e-mail" }).fill(other);
    await again.getByRole("button", { name: "Je participe" }).click();
    await expect(again.getByRole("alert")).toHaveText(
      "Une participation a déjà été enregistrée depuis cette connexion.",
      { timeout: 20_000 },
    );

    await again.getByRole("textbox", { name: "Ton adresse e-mail" }).fill(email);
    await again.getByRole("button", { name: "Je participe" }).click();
    await expect(again.getByRole("status")).toHaveText("C’est noté, bonne chance !", {
      timeout: 20_000,
    });
  } finally {
    await admin.from("contest_entries").delete().in("email", [email, other]);
  }
});
