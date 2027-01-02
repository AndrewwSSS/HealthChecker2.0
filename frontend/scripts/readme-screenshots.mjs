// Takes the README screenshots (docs/screenshots/) from the demo account.
// Needs the app running (make up) and the demo data (make demo). From the repo root:
//   node frontend/scripts/readme-screenshots.mjs
import path from 'node:path';
import { chromium } from 'playwright';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');
const out = path.join(repoRoot, 'docs', 'screenshots');
const base = `http://localhost:${process.env.FRONTEND_HOST_PORT || 3000}`;
const browser = await chromium.launch();

async function session(viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  await page.goto(`${base}/login`);
  await page.fill('input[name="username"]', 'demo');
  await page.fill('input[name="password"]', 'Demo-pass-2026');
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => u.pathname !== '/login');
  return page;
}
const settle = (page) => page.waitForTimeout(1500); // bars and charts animate in
const shot = async (page, name) => {
  await page.mouse.move(0, 0);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(name);
};

try {
  const page = await session({ width: 1440, height: 900 });

  await page.goto(`${base}/`);
  await page.getByRole('heading', { name: 'Active goals' }).waitFor();
  await settle(page);
  await shot(page, 'dashboard');

  await page.goto(`${base}/goals`);
  await page.getByText('Get down to 78 kg').first().waitFor();
  await settle(page);
  await shot(page, 'goals');

  await page.goto(`${base}/metrics`);
  await page.getByRole('button', { name: 'Charts' }).or(page.getByRole('tab', { name: 'Charts' })).first().click();
  await page.locator('select').filter({ hasText: 'Pick a measurement' }).first().selectOption({ label: 'Weight (kg)' });
  await page.locator('.recharts-surface').first().waitFor();
  await settle(page);
  await shot(page, 'metrics');

  await page.goto(`${base}/meals`);
  await page.getByRole('heading', { name: 'Breakfast' }).first().waitFor();
  await settle(page);
  await shot(page, 'meals');

  await page.goto(`${base}/trainings`);
  await page.getByLabel('Type').first().selectOption('power');
  const strengthHeading = page.getByRole('heading', { name: 'Strength' }).first();
  await strengthHeading.waitFor();
  await page.waitForTimeout(800);
  // Open the newest strength training's exercises, keep the page at the top.
  const card = strengthHeading.locator('xpath=ancestor::*[.//button[normalize-space()="Show exercises"]][1]');
  await card.getByRole('button', { name: 'Show exercises' }).click();
  await settle(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, 'trainings');
  await page.close();

  const mobile = await session({ width: 390, height: 844 });
  await mobile.goto(`${base}/`);
  await mobile.getByRole('heading', { name: 'Active goals' }).waitFor();
  await settle(mobile);
  await shot(mobile, 'dashboard-mobile');
  await mobile.close();
} finally {
  await browser.close();
}
