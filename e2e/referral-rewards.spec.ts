import { expect, test, type Page } from "./fixtures";
import fr from "../messages/fr.json";
import {
  cleanup,
  createBooster,
  createCard,
  createPlayer,
  giveCoins,
  referralCodeOf,
  setShopSlot,
  waitForShopWindowMargin,
  type Player,
} from "../tests/integration/supabase";

test.afterAll(cleanup);

// A cold `next dev` compiles the pages on first visit; a window change would split a test.
test.beforeEach(async () => {
  test.setTimeout(180_000);
  await waitForShopWindowMargin(60);
});

async function signIn(page: Page, player: Player) {
  await page.goto("/fr/login");
  await page.getByLabel("E-mail").fill(player.email);
  await page.getByLabel("Mot de passe").fill(player.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/fr$/, { timeout: 20_000 });
}

async function createReferee(referrer: Player): Promise<Player> {
  const code = await referralCodeOf(referrer.id);
  if (!code) throw new Error("no Code de parrainage");
  const referee = await createPlayer({ referral_code: code });
  await giveCoins(referee.id, 1000);
  return referee;
}

/** The filleul's first opening, through the slot RPC with a cheap test booster. */
async function firstOpening(referee: Player): Promise<void> {
  await createCard("rare");
  const boosterId = await createBooster({ rare: 1 }, 100, true, 5, 0);
  const { data: offer, error } = await referee.client.rpc("get_booster_shop_offer");
  if (error) throw error;
  const windowIndex = Number(offer.window_index);
  await setShopSlot(referee.id, windowIndex, 0, boosterId);
  const opened = await referee.client.rpc("open_booster_shop_slot", {
    p_window_index: windowIndex,
    p_slot_index: 0,
  });
  if (opened.error) throw opened.error;
}

/** The value of a term of the definition list (dl/dt/dd) of the page. */
function valueOfTerm(page: Page, term: RegExp) {
  return page.locator("dt").filter({ hasText: term }).locator("xpath=following-sibling::dd[1]");
}

test("the Parrain sees one pending and one rewarded Parrainage on their tab", async ({ page }) => {
  const referrer = await createPlayer();
  const opened = await createReferee(referrer);
  await createReferee(referrer);
  await firstOpening(opened);
  await signIn(page, referrer);

  await page.goto(`/fr/players/${referrer.id}/referral`, { timeout: 60_000 });

  await expect(valueOfTerm(page, /en attente/i)).toHaveText("1");
  await expect(valueOfTerm(page, /récompensés/i)).toHaveText("1");
});

test("the Filleul is told their code is taken into account, then that the 150 coins were received", async ({
  page,
}) => {
  const referrer = await createPlayer();
  const referee = await createReferee(referrer);
  await signIn(page, referee);

  await page.goto(`/fr/players/${referee.id}/referral`, { timeout: 60_000 });
  await expect(page.getByText(fr.Referral.refereeStatusPending)).toBeVisible();
  await expect(page.getByText(fr.Referral.refereeStatusSettled)).toHaveCount(0);

  await firstOpening(referee);
  await page.reload();

  await expect(page.getByText(fr.Referral.refereeStatusSettled)).toBeVisible();
  await expect(page.getByText(fr.Referral.refereeStatusPending)).toHaveCount(0);
});
