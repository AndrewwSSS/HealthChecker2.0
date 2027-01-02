// Records the README walkthrough video (docs/screenshots/walkthrough.mp4) with the demo account:
// a tour of every page, about 90 seconds, with the phone version at the end.
// GitHub plays it only from an upload link: attach it to the pull request
// (gh pr edit --attach docs/screenshots/walkthrough.mp4) and put the link it creates in README.md.
// What the tour adds or changes is put back at the end, so the demo data stays the same.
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
const api = `http://localhost:${process.env.DJANGO_HOST_PORT || 8000}`;
const desktop = { width: 1280, height: 800 };
const phone = { width: 390, height: 760 };
const videoDir = mkdtempSync(path.join(os.tmpdir(), 'walkthrough-'));

// Videos don't show the mouse, so draw one that follows it.
const cursorScript = () => {
  window.addEventListener('DOMContentLoaded', () => {
    const dot = document.createElement('div');
    Object.assign(dot.style, {
      position: 'fixed', left: '-50px', top: '0', width: '18px', height: '18px', margin: '-9px 0 0 -9px', padding: '0',
      border: '0', overflow: 'visible', borderRadius: '50%', background: 'rgba(255,255,255,0.85)',
      boxShadow: '0 0 0 3px rgba(80,170,255,0.6)', pointerEvents: 'none', transition: 'transform 120ms',
    });
    // A popover can be drawn over open dialogs; showing it again puts it on top of a newer one.
    dot.popover = 'manual';
    document.body.appendChild(dot);
    const raise = () => { dot.hidePopover(); dot.showPopover(); };
    raise();
    new MutationObserver(raise).observe(document.body, { subtree: true, attributeFilter: ['open'] });
    addEventListener('toggle', (e) => { if (e.target !== dot && e.newState === 'open') raise(); }, true);
    addEventListener('mousemove', (e) => { dot.style.left = `${e.clientX}px`; dot.style.top = `${e.clientY}px`; }, true);
    addEventListener('mousedown', () => { dot.style.transform = 'scale(0.7)'; }, true);
    addEventListener('mouseup', () => { dot.style.transform = ''; }, true);
  });
};

const browser = await chromium.launch();

/** Opens a recorded page with helpers that move and type like a person. */
async function recordedPage(size, options = {}) {
  const ctx = await browser.newContext({ viewport: size, recordVideo: { dir: videoDir, size }, ...options });
  await ctx.addInitScript(cursorScript);
  const page = await ctx.newPage();
  page.setDefaultTimeout(10_000);
  const opened = Date.now();
  const pause = (ms) => page.waitForTimeout(ms);

  let mouse = { x: size.width / 2, y: size.height / 2 };
  // About 0.4 s, slow at both ends.
  const glide = async (x, y, ms = 380) => {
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
  const scrollTo = async (locator, block = 'center') => {
    await locator.evaluate((el, b) => el.scrollIntoView({ behavior: 'smooth', block: b }), block);
    await pause(750);
  };
  const scrollBy = async (top) => {
    await page.evaluate((y) => window.scrollBy({ top: y, behavior: 'smooth' }), top);
    await pause(900);
  };
  const hover = async (locator) => {
    await locator.waitFor();
    let box = await locator.boundingBox();
    if (box.y < 60 || box.y + box.height > size.height - 60) {
      // The header and the phone's menu are always on the screen.
      if (!(await locator.evaluate((el) => Boolean(el.closest('header'))))) {
        await scrollTo(locator);
        box = await locator.boundingBox();
      }
    }
    await glide(box.x + box.width / 2, box.y + box.height / 2);
  };
  const click = async (locator) => {
    await hover(locator);
    await pause(80);
    await locator.click();
  };
  const type = async (locator, text, delay = 55) => {
    await click(locator);
    await locator.press('ControlOrMeta+a');
    await locator.pressSequentially(text, { delay });
  };
  const choose = async (select, option) => {
    await hover(select);
    await select.selectOption(option);
    await pause(400);
  };

  /** Opens a page from the menu, at its top: the app keeps the scroll position of the page before. */
  const open = async (name) => {
    await click(page.getByRole('link', { name, exact: true }));
    await page.evaluate(() => window.scrollTo(0, 0));
  };

  let start = 0;
  return {
    page, pause, glide, scrollTo, scrollBy, hover, click, type, choose, open,
    button: (name) => page.getByRole('button', { name, exact: true }),
    dialog: page.getByRole('dialog').filter({ visible: true }),
    startHere: () => { start = (Date.now() - opened) / 1000; }, // skips the blank start
    length: () => (Date.now() - opened) / 1000 - start,
    /** Closes the page and returns its part of the video. */
    finish: async (length) => {
      const file = await page.video().path();
      await ctx.close();
      return { file, start, length };
    },
  };
}

/** Remembers what the tour creates and today's measurements, and puts everything back. */
function trackChanges(page) {
  const lists = ['meals/create', 'saved-meals', 'trainings', 'saved-trainings', 'goals'];
  const reads = [];
  const created = [];
  let day = null;
  page.on('response', (res) => {
    if (res.request().method() !== 'POST' || !res.ok()) return;
    const name = new URL(res.url()).pathname.replace(/^\/api\/v1\/|\/$/g, '');
    if (lists.includes(name)) {
      reads.push(res.json().then(({ id }) => created.push(`${name.replace('/create', '')}/${id}`)));
    } else if (name === 'daily-metrics/get-or-create' && !day) {
      day = { date: res.request().postDataJSON().date };
      reads.push(res.json().then(({ measurements }) => { day.measurements = measurements; }));
    }
  });
  return async () => {
    await Promise.all(reads);
    if (!day) return; // stopped before the dashboard
    await page.evaluate(async ({ root, paths, data }) => {
      const headers = { Authorization: `Bearer ${window.__accessToken}`, 'Content-Type': 'application/json' };
      const send = async (url, init) => {
        const res = await fetch(`${root}/api/v1/${url}`, { headers, ...init });
        if (!res.ok) throw new Error(`Could not undo ${url}: ${res.status}`);
      };
      for (const p of paths) await send(`${p}/`, { method: 'DELETE' });
      await send('daily-metrics/update', { method: 'POST', body: JSON.stringify(data) });
    }, { root: api, paths: created, data: { date: day.date, measurements: day.measurements } });
  };
}

async function logIn(page) {
  await page.goto(`${base}/login`);
  await page.fill('input[name="username"]', 'demo');
  await page.fill('input[name="password"]', 'Demo-pass-2026');
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => u.pathname !== '/login');
}

async function desktopTour() {
  const t = await recordedPage(desktop);
  const { page, pause, click, type, choose, hover, open, button, dialog } = t;
  const undo = trackChanges(page);

  let length;
  try {
    await page.goto(`${base}/login`);
    await page.getByLabel('Username').waitFor();
    t.startHere();
    await pause(1000);
    await type(page.getByLabel('Username'), 'demo');
    await type(page.getByLabel('Password', { exact: true }), 'Demo-pass-2026', 35);
    await click(button('Log in'));

    // Dashboard: water, then the body map with a new body fat value.
    await page.getByRole('heading', { name: 'Active goals' }).waitFor();
    await pause(2200);
    await click(page.getByRole('button', { name: 'Add 250 ml of water' }));
    await pause(1300);
    await click(page.locator('summary', { hasText: 'More measurements' }));
    await pause(300);
    await t.scrollTo(page.getByLabel('Waist (cm)'));
    await pause(1300);
    await type(page.getByLabel('Waist (cm)'), '88.5');
    await pause(900);
    await type(page.getByLabel('Body fat (%)'), '19');
    await pause(1700);

    // Meals: a snack, the photo analysis window, and a template.
    await open('Food');
    await page.getByRole('heading', { name: 'Breakfast' }).first().waitFor();
    await pause(900);
    await click(button('Add meal'));
    await choose(dialog.getByLabel('Meal type'), 'snack');
    await click(dialog.getByRole('button', { name: 'Add meal' }));
    await click(page.getByRole('button', { name: 'Add product to Snack' }).last());
    await type(dialog.getByLabel('Search'), 'banana');
    await click(dialog.getByText('Banana', { exact: true }));
    await type(dialog.getByLabel('Grams'), '120');
    await click(dialog.getByRole('button', { name: 'Add product' }));
    await dialog.waitFor({ state: 'hidden' });
    await pause(900);
    const snackMenu = page.getByRole('button', { name: 'More actions for Snack' }).last();
    await click(snackMenu);
    await click(button('Analyze photo').filter({ visible: true }));
    await hover(dialog.getByText('Choose photo'));
    await pause(1500);
    await click(dialog.getByRole('button', { name: 'Cancel' }));
    await click(snackMenu);
    await click(button('Save as template').filter({ visible: true }));
    await type(dialog.getByLabel('Template name'), 'Banana snack', 45);
    await click(dialog.getByRole('button', { name: 'Save template' }));
    await dialog.waitFor({ state: 'hidden' });
    await t.scrollTo(page.getByRole('heading', { name: 'Meals', level: 1 }), 'end');
    await click(page.getByText('Saved templates', { exact: true }));
    await pause(1400);

    // Products and dishes.
    await open('Products');
    await type(page.getByLabel('Search'), 'chicken');
    await pause(1300);
    await open('Dishes');
    await click(page.getByRole('button', { name: 'More actions for Chicken rice bowl' }).filter({ visible: true }));
    await click(button('Edit').filter({ visible: true }));
    await pause(1300);
    await hover(dialog.getByRole('button', { name: 'Suggest with AI' }));
    await pause(1500);
    await click(dialog.getByRole('button', { name: 'Cancel' }));

    // Trainings: log one, add an exercise, tick its set.
    await open('Training');
    await page.getByRole('heading', { name: 'Strength' }).first().waitFor();
    await pause(800);
    await click(button('Log training'));
    await type(dialog.getByLabel(/^Duration/), '45');
    await click(dialog.getByRole('button', { name: 'Save' }));
    await dialog.waitFor({ state: 'hidden' });
    await pause(500);
    await click(button('Add exercise').first());
    await type(dialog.getByLabel('Filter'), 'bench');
    await click(dialog.getByText('Bench Press', { exact: true }));
    await click(dialog.getByRole('button', { name: 'Add exercise' }));
    await dialog.waitFor({ state: 'hidden' });
    const addSet = page.getByRole('button', { name: 'Add set to Bench Press' });
    if (!(await addSet.isVisible())) await click(button('Show exercises').first());
    await click(addSet);
    await type(page.getByLabel('Weight (kg), new set of Bench Press'), '70');
    await type(page.getByLabel('Reps, new set of Bench Press'), '8');
    await click(button('Add set').filter({ visible: true }).first());
    await click(page.getByText('Set 1: 70 kg × 8'));
    await pause(1300);
    await t.scrollTo(page.getByRole('heading', { name: 'Trainings', level: 1 }), 'end');
    await click(page.getByText('Saved templates', { exact: true }));
    await pause(1200);
    await open('Exercises');
    await pause(1500);

    // Metrics: the day's record and the weight chart.
    await open('Progress');
    await page.getByLabel('Water (ml)').waitFor();
    await pause(1300);
    await t.scrollTo(page.getByRole('heading', { name: 'Body measurements' }), 'start');
    await t.scrollBy(-130);
    await pause(1700);
    await t.scrollTo(page.getByRole('heading', { name: 'Metrics', level: 1 }), 'end');
    await click(page.getByText('Charts', { exact: true }));
    await choose(page.getByLabel('Measurement', { exact: true }), { label: 'Weight (kg)' });
    await page.locator('.recharts-surface').first().waitFor();
    await t.scrollBy(260);
    await t.glide(820, 430, 700);
    await pause(1300);

    // Goals: add one.
    await open('Goals');
    await page.getByText('Stay under 2,300 kcal').first().waitFor();
    await pause(1300);
    await click(button('Add goal'));
    await type(dialog.getByLabel('Goal name'), 'Under 250 g of carbs', 45);
    await choose(dialog.getByLabel('Goal type'), 'carbohydrates');
    await type(dialog.getByLabel('Daily limit (g)'), '250');
    await click(dialog.getByRole('button', { name: 'Save' }));
    await dialog.waitFor({ state: 'hidden' });
    await t.scrollTo(page.getByText('Under 250 g of carbs').first());
    await pause(1500);

    await open('Profile');
    await pause(1700);
    length = t.length();
  } finally {
    await undo();
  }
  return t.finish(length);
}

async function phoneTour() {
  // Logs in without recording, then reuses the session.
  const login = await browser.newContext({ viewport: phone });
  await logIn(await login.newPage());
  const storageState = await login.storageState();
  await login.close();

  const t = await recordedPage(phone, { storageState, hasTouch: true, isMobile: true });
  const { page, pause, click, open } = t;
  await page.goto(`${base}/`);
  await page.getByRole('heading', { name: 'Active goals' }).waitFor();
  await pause(600); // the main window opens
  t.startHere();
  await pause(1300);
  await click(page.locator('summary', { hasText: 'More measurements' }));
  await t.scrollTo(page.getByLabel('Waist (cm)'));
  await pause(1700);
  await open('Training');
  await pause(1500);
  await open('Progress');
  await pause(1800);
  return t.finish(t.length());
}

try {
  const parts = [await desktopTour(), await phoneTour()];
  const { width, height } = desktop;
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error',
    ...parts.flatMap((p) => ['-ss', String(p.start), '-t', String(p.length), '-i', p.file]),
    // The phone part sits in the middle of the same frame.
    '-filter_complex',
    `[0:v]fps=30,setsar=1[a];[1:v]fps=30,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=0x0b1730,setsar=1[b];[a][b]concat=n=2:v=1[v]`,
    // H.264 that every browser plays; full size, 30 fps, no sound.
    '-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', '-an', mp4,
  ]);
  console.log(mp4);
} finally {
  await browser.close();
  rmSync(videoDir, { recursive: true, force: true });
}
