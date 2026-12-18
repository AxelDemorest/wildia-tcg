import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "./fixtures";
import {
  admin,
  adoptUserByEmail,
  cleanup,
  createOAuthCode,
  createPlayer,
  createProviderAccount,
  referralCodeOf,
  uniqueName,
} from "../tests/integration/supabase";
import fr from "../messages/fr.json";

test.afterAll(cleanup);

// A cold `next dev` compiles the routes on first visit.
test.beforeEach(() => {
  test.setTimeout(120_000);
});

const auth = (fr as unknown as { Auth: Record<string, unknown> }).Auth;
const notApplied = auth.referralNotApplied as string;
const acceptanceNotApplied = (auth.acceptance as Record<string, string>).referralNotApplied;

const checkInbox = (page: Page) =>
  page.getByRole("status").filter({ hasText: /vérifiez votre boîte/i });

/** A new player's Code de parrainage: the one a visitor types to become their Filleul. */
async function aParrainCode() {
  const parrain = await createPlayer();
  const code = await referralCodeOf(parrain.id);
  if (!code) throw new Error("no Code de parrainage");
  return { parrain, code };
}

async function parrainagesOf(refereeId: string) {
  const { data, error } = await admin
    .from("referrals")
    .select("referrer_id, rewarded_at")
    .eq("referee_id", refereeId);
  if (error) throw error;
  return data;
}

async function signUpByEmail(page: Page, referralCode: string) {
  const email = `test-${randomUUID().slice(0, 8)}@example.test`;
  await page.goto("/fr/signup");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Pseudo", { exact: true }).fill(uniqueName("Testeur E2E"));
  await page.getByLabel("Mot de passe").fill(randomUUID());
  await page.getByLabel(/Code de parrainage/).fill(referralCode);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "S'inscrire" }).click();
  await expect(checkInbox(page)).toBeVisible();
  return email;
}

/**
 * Types a code on the signup, clicks Google, and plays what comes next: the authorize endpoint is
 * Supabase's then Google's (answered by the test), and Supabase Auth's part is to make the account
 * and the auth code, which the callback URL of the authorize request then receives.
 */
async function signUpWithGoogle(page: Page, referralCode: string) {
  let authorizeUrl: URL | undefined;
  await page.route("**/auth/v1/authorize**", async (route) => {
    authorizeUrl = new URL(route.request().url());
    await route.fulfill({ contentType: "text/html", body: "<p>Google (stub)</p>" });
  });

  await page.goto("/fr/signup");
  await page.getByLabel(/Code de parrainage/).fill(referralCode);
  await page.getByRole("button", { name: "Continuer avec Google" }).click();

  await expect.poll(() => authorizeUrl?.searchParams.get("provider")).toBe("google");
  await page.waitForURL(/\/auth\/v1\/authorize/);
  const redirectTo = authorizeUrl?.searchParams.get("redirect_to");
  const codeChallenge = authorizeUrl?.searchParams.get("code_challenge");
  expect(redirectTo).toBeTruthy();
  expect(codeChallenge).toBeTruthy();

  const account = createProviderAccount("google", { name: "Gina Google" });
  const callback = new URL(redirectTo!);
  callback.searchParams.set("code", createOAuthCode(account.id, codeChallenge!));
  await page.goto(callback.toString());
  return { account, redirectTo: new URL(redirectTo!) };
}

test("an e-mail sign-up with another player's code makes a pending Parrainage to that player", async ({
  page,
}) => {
  const { parrain, code } = await aParrainCode();

  const email = await signUpByEmail(page, code);

  const filleulId = await adoptUserByEmail(email);
  expect(await parrainagesOf(filleulId)).toEqual([{ referrer_id: parrain.id, rewarded_at: null }]);
  // A known code gets no « not applied » message.
  await expect(page.getByText(notApplied)).toHaveCount(0);
});

test("an e-mail sign-up with an unknown code asks to check the inbox with the « not applied » message, and a code that is known gets none", async ({
  page,
}) => {
  const unknown = await signUpByEmail(page, "ZZZZZZZZ");

  await expect(checkInbox(page)).toBeVisible();
  await expect(page.getByText(notApplied)).toBeVisible();
  expect(await parrainagesOf(await adoptUserByEmail(unknown))).toEqual([]);

  const { code } = await aParrainCode();
  await signUpByEmail(page, code);

  await expect(checkInbox(page)).toBeVisible();
  await expect(page.getByText(notApplied)).toHaveCount(0);
});

test("Google from the signup with another player's code carries the code in the callback URL, then the new account has a Parrainage to that player", async ({
  page,
}) => {
  const { parrain, code } = await aParrainCode();

  const { account, redirectTo } = await signUpWithGoogle(page, code);

  expect(redirectTo.searchParams.get("referralCode")).toBe(code);
  // A new account is held on the acceptance screen, with no « not applied » message.
  await expect(page).toHaveURL(/\/fr\/acceptance/, { timeout: 20_000 });
  await expect(page.getByText(acceptanceNotApplied)).toHaveCount(0);
  expect(await parrainagesOf(account.id)).toEqual([{ referrer_id: parrain.id, rewarded_at: null }]);
});

test("Google from the signup with an unknown code lands on the acceptance screen with the « not applied » message and no Parrainage", async ({
  page,
}) => {
  const { account } = await signUpWithGoogle(page, "ZZZZZZZZ");

  await expect(page).toHaveURL(/\/fr\/acceptance/, { timeout: 20_000 });
  await expect(page.getByText(acceptanceNotApplied)).toBeVisible();
  expect(await parrainagesOf(account.id)).toEqual([]);
});
