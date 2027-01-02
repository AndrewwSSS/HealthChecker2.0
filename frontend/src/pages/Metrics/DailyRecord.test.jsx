import { beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ToastProvider } from '../../contexts/ToastContext';
import { fakeApi, requests } from '../../test/fakeApi';
import DailyRecord from './DailyRecord';

const LOAD = 'POST /api/v1/daily-metrics/get-or-create';
const SAVE = 'POST /api/v1/daily-metrics/update';
const TYPES = [
  { id: 1, name: 'weight', unit: 'kg', category: 'body', is_system: true },
  { id: 2, name: 'waist', unit: 'cm', category: 'body', is_system: true },
];

const weight = page.getByLabelText('Weight (kg)');
const lastSaved = () => requests(SAVE).at(-1)?.body.measurements;

beforeEach(async () => {
  fakeApi({
    [LOAD]: { measurements: { weight: 80, waist: 90 } },
    [SAVE]: {},
    'GET /api/v1/daily-metrics/latest/': [],
  });
  await render(<ToastProvider><DailyRecord types={TYPES} /></ToastProvider>);
  await expect.element(weight).toHaveValue(80);
});

test('a typed value is saved, and the page says so', async () => {
  await weight.fill('81.5');

  await expect.element(page.getByText('Measurements saved.')).toBeVisible();
  expect(lastSaved()).toEqual({ weight: 81.5, waist: 90 });
});

test('clearing a field deletes its value', async () => {
  await weight.clear();

  await vi.waitFor(() => expect(lastSaved()).toEqual({ weight: null, waist: 90 }));
});

test('an unfinished number deletes nothing', async () => {
  await weight.click();
  await userEvent.keyboard('{ControlOrMeta>}a{/ControlOrMeta}-');

  await vi.waitFor(() => expect(lastSaved()).toEqual({ waist: 90 }));
});

test('another day loads only after the change is saved for its own day', async () => {
  const day = page.getByLabelText('Date').element().value;
  await weight.fill('82');
  await page.getByLabelText('Date').fill('2026-12-01');

  await vi.waitFor(() => expect(requests(LOAD)).toHaveLength(2));
  expect(requests().map((r) => r.name).filter((n) => n === LOAD || n === SAVE)).toEqual([LOAD, SAVE, LOAD]);
  expect(requests(SAVE)[0].body).toEqual({ date: day, measurements: { weight: 82, waist: 90 } });
  expect(requests(LOAD)[1].body).toEqual({ date: '2026-12-01' });
});
