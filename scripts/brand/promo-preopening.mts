/**
 * Captures the pre-opening promo artboard (`/fr/promo`, dev server running) as a 2160×2160 PNG
 * in `assets/promo/wildia-pre-ouverture.png`. Pass `?a=<slug>&b=<slug>` to swap the two cards.
 *   npx tsx scripts/brand/promo-preopening.mts [url]
 */
import path from "node:path";
import { chromium } from "@playwright/test";

const URL = process.argv[2] ?? "http://localhost:3000/fr/promo";
const TARGET = path.resolve(import.meta.dirname, "../../assets/promo/wildia-pre-ouverture.png");

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1200, height: 1200 },
  deviceScaleFactor: 2,
});
await page.goto(URL, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.locator("#promo").screenshot({ path: TARGET, animations: "disabled" });
await browser.close();
console.log(TARGET);
