// Records the README walkthrough video (docs/screenshots/walkthrough.mp4) with the demo account.
// GitHub plays it only from an upload link: attach it to the pull request
// (gh pr edit --attach docs/screenshots/walkthrough.mp4) and put the link it creates in README.md.
// dashboard → add a snack → goals → a strength training → weight chart. The snack it adds is deleted again at the end.
// Needs the app running (make up), the demo data (make demo) and ffmpeg. From the repo root:
//   node frontend/scripts/readme-walkthrough.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');
const mp4 = path.join(repoRoot, 'docs', 'screenshots', 'walkthrough.mp4');
const base = `http://localhost:${process.env.FRONTEND_HOST_PORT || 3000}`;
const size = { width: 1280, height: 800 };
const videoDir = mkdtempSync(path.join(os.tmpdir(), 'walkthrough-'));

// Videos don't show the mouse, so draw one that follows it.
const cursorScript = () => {
  window.addEventListener('DOMContentLoaded', () => {
    const dot = document.createElement('div');
    Object.assign(dot.style, {
      position: 'fixed', left: '0', top: '0', width: '18px', height: '18px', margin: '-9px 0 0 -9px',
      borderRadius: '50%', background: 'rgba(255,255,255,0.85)', boxShadow: '0 0 0 3px rgba(80,170,255,0.6)',
      pointerEvents: 'none', zIndex: '2147483647', transition: 'transform 120ms',
    });
    document.body.appendChild(dot);
    addEventListener('mousemove', (e) => { dot.style.left = `${e.clientX}px`; dot.style.top = `${e.clientY}px`; });
    addEventListener('mousedown', () => { dot.style.transform = 'scale(0.7)'; });
    addEventListener('mouseup', () => { dot.style.transform = ''; });
  });
};

const browser = await chromium.launch();
try {
  // Log in without recording, then reuse the session (refresh token cookie).
  const login = await browser.newContext({ viewport: size });
  const lp = await login.newPage();
  await lp.goto(`${base}/login`);
  await lp.fill('input[name="username"]', 'demo');
  await lp.fill('input[name="password"]', 'Demo-pass-2026');
  await lp.click('button[type="submit"]');
  await lp.waitForURL((u) => u.pathname !== '/login');
  const storageState = await login.storageState();
  await login.close();

  const ctx = await browser.newContext({ viewport: size, storageState, recordVideo: { dir: videoDir, size } });
  await ctx.addInitScript(cursorScript);
  const page = await ctx.newPage();
  const pause = (ms) => page.waitForTimeout(ms);
  // Glide the cursor like a hand would: about 0.6 s, slow at both ends.
  let mouse = { x: 640, y: 400 };
  const glide = async (x, y, ms = 600) => {
    const from = mouse;
    const steps = Math.round(ms / 16);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      await page.mouse.move(from.x + (x - from.x) * ease, from.y + (y - from.y) * ease);
      await pause(16);
    }
    mouse = { x, y };
  };
  const click = async (locator) => {
    const box = await locator.boundingBox();
    await glide(box.x + box.width / 2, box.y + box.height / 2);
    await pause(200);
    await locator.click();
  };

  const started = Date.now();
  await page.goto(`${base}/`);
  await page.getByRole('heading', { name: 'Active goals' }).waitFor();
  await page.mouse.move(640, 400);
  const trimStart = (Date.now() - started) / 1000; // skip the blank start
  await pause(2200);

  // Add a snack: banana, 120 g.
  await click(page.getByRole('link', { name: 'Food' }));
  await page.getByRole('heading', { name: 'Breakfast' }).first().waitFor();
  await pause(900);
  await click(page.getByRole('button', { name: 'Add meal' }));
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Meal type').selectOption('snack');
  await pause(500);
  const created = page.waitForResponse((r) => r.url().includes('/api/v1/meals/create/') && r.status() === 201);
  await click(dialog.getByRole('button', { name: 'Add meal' }));
  const snackId = (await (await created).json()).id;
  const addToSnack = page.getByRole('button', { name: 'Add product to snack' }).last();
  await addToSnack.waitFor();
  await pause(600);
  await click(addToSnack);
  await dialog.getByLabel('Search').pressSequentially('banana', { delay: 90 });
  await pause(700);
  await click(dialog.getByText('Banana', { exact: true }));
  await dialog.getByLabel('Grams').fill('');
  await dialog.getByLabel('Grams').pressSequentially('120', { delay: 120 });
  await pause(400);
  await click(dialog.getByRole('button', { name: 'Add product' }));
  // Scroll smoothly to the new snack.
  await page.getByRole('heading', { name: 'Snack' }).last().evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  await pause(1500);

  // Goals: the calorie limit bar has moved.
  await click(page.getByRole('link', { name: 'Progress' }));
  await click(page.getByRole('link', { name: 'Goals' }));
  await page.getByText('Stay under 2,300 kcal').first().waitFor();
  await pause(2200);

  // Trainings: open a strength session and scroll through its sets.
  await click(page.getByRole('link', { name: 'Training', exact: true }));
  const type = page.getByLabel('Type').first();
  await type.waitFor();
  await pause(700);
  const typeBox = await type.boundingBox();
  await glide(typeBox.x + typeBox.width / 2, typeBox.y + typeBox.height / 2);
  await type.selectOption('power');
  const strengthHeading = page.getByRole('heading', { name: 'Strength' }).first();
  await strengthHeading.waitFor();
  await pause(800);
  const session = strengthHeading.locator('xpath=ancestor::*[.//button[normalize-space()="Show exercises"]][1]');
  await click(session.getByRole('button', { name: 'Show exercises' }));
  await pause(700);
  await page.evaluate(() => window.scrollBy({ top: 520, behavior: 'smooth' }));
  await pause(2000);

  // Metrics: the weight chart.
  await click(page.getByRole('link', { name: 'Progress' }));
  await click(page.getByRole('button', { name: 'Charts' }).or(page.getByRole('tab', { name: 'Charts' })).first());
  await page.locator('select').filter({ hasText: 'Pick a measurement' }).first().selectOption({ label: 'Weight (kg)' });
  await page.locator('.recharts-surface').first().waitFor();
  await glide(900, 300, 800);
  await pause(2500);
  const length = (Date.now() - started) / 1000 - trimStart;

  // Remove the snack again (after the recorded part), so the demo data stays the same.
  await page.evaluate(async ({ api, id }) => {
    await fetch(`${api}/api/v1/meals/${id}/`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${window.__accessToken}` },
    });
  }, { api: `http://localhost:${process.env.DJANGO_HOST_PORT || 8000}`, id: snackId });

  const video = await page.video().path();
  await ctx.close(); // finishes the video file

  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-ss', String(trimStart), '-t', String(length), '-i', video,
    // H.264 that every browser plays; full size, 30 fps, no sound.
    '-vf', 'fps=30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', '-an', mp4,
  ]);
  console.log(mp4);
} finally {
  await browser.close();
  rmSync(videoDir, { recursive: true, force: true });
}
