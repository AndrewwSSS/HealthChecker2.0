// Take a screenshot of a page of the running app.
// Usage: node frontend/scripts/screenshot.mjs <url> [label] [--mobile]
// Logs in first when SCREENSHOT_USER and SCREENSHOT_PASSWORD are set in the root .env.
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = path.join(repoRoot, 'temporary screenshots');

const args = process.argv.slice(2);
const mobile = args.includes('--mobile');
const [url, label] = args.filter((a) => a !== '--mobile');

if (!url) {
  console.error('Usage: node frontend/scripts/screenshot.mjs <url> [label] [--mobile]');
  process.exit(1);
}
const target = new URL(url);
if (!['localhost', '127.0.0.1'].includes(target.hostname)) {
  console.error('Only localhost URLs are allowed, so test credentials never go to another site.');
  process.exit(1);
}
if (label && !/^[\w-]+$/.test(label)) {
  console.error('Label may contain only letters, digits, "-" and "_".');
  process.exit(1);
}

try {
  process.loadEnvFile(path.join(repoRoot, '.env'));
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}
const { SCREENSHOT_USER: user, SCREENSHOT_PASSWORD: password } = process.env;

// Next free number: screenshot-N.png or screenshot-N-label.png, never overwritten.
async function nextFilePath() {
  await mkdir(outDir, { recursive: true });
  const numbers = (await readdir(outDir))
    .map((name) => name.match(/^screenshot-(\d+)/)?.[1])
    .filter(Boolean)
    .map(Number);
  const n = Math.max(0, ...numbers) + 1;
  return path.join(outDir, `screenshot-${n}${label ? `-${label}` : ''}.png`);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: mobile ? 3 : 2,
  });

  if (user && password && target.pathname !== '/login') {
    await page.goto(new URL('/login', target).href);
    await page.fill('input[name="username"]', user);
    await page.fill('input[name="password"]', password);
    await page.click('button[type="submit"]');
    try {
      await page.waitForURL((u) => u.pathname !== '/login', { timeout: 10_000 });
    } catch {
      throw new Error('Login failed: check SCREENSHOT_USER / SCREENSHOT_PASSWORD in .env.');
    }
  }

  await page.goto(target.href, { waitUntil: 'networkidle' });
  const file = await nextFilePath();
  await page.screenshot({ path: file, fullPage: true });
  console.log(file);
} finally {
  await browser.close();
}
