// Take a screenshot of a page of the running app.
// Usage: node frontend/scripts/screenshot.mjs <url | /path> [label] [--mobile]
// A bare /path goes to http://localhost:<FRONTEND_HOST_PORT, default 3000>.
// Logs in first when SCREENSHOT_USER and SCREENSHOT_PASSWORD are set in the root .env.
// Works on Windows, macOS and Linux (Node 20.12+).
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
  console.error('Usage: node frontend/scripts/screenshot.mjs <url | /path> [label] [--mobile]');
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

const target = new URL(url, `http://localhost:${process.env.FRONTEND_HOST_PORT || 3000}`);
if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)) {
  console.error('Only localhost URLs are allowed, so test credentials never go to another site.');
  process.exit(1);
}

async function open(page, href) {
  try {
    await page.goto(href, { waitUntil: 'load' });
  } catch (err) {
    if (err.message.includes('ERR_CONNECTION_REFUSED')) {
      throw new Error(`Nothing is running at ${new URL(href).origin}. Start the app first (make up or npm run dev).`);
    }
    throw err;
  }
  // Vite keeps a live-reload connection open, so "network idle" may never come: wait at most 5 s.
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
}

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
    await open(page, new URL('/login', target).href);
    await page.fill('input[name="username"]', user);
    await page.fill('input[name="password"]', password);
    await page.click('button[type="submit"]');
    try {
      await page.waitForURL((u) => u.pathname !== '/login', { timeout: 10_000 });
    } catch {
      throw new Error('Login failed: check SCREENSHOT_USER / SCREENSHOT_PASSWORD in .env.');
    }
  }

  await open(page, target.href);
  const file = await nextFilePath();
  await page.screenshot({ path: file, fullPage: true });
  console.log(file);
} finally {
  await browser.close();
}
