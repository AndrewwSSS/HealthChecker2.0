import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ToastProvider } from '../../contexts/ToastContext';
import { fakeApi, later, reply, requests } from '../../test/fakeApi';
import MealsPage from './MealsPage';

const MEALS = 'GET /api/v1/meals/';
const SEARCH = 'GET /api/v1/products/';
const ADD = 'POST /api/v1/meals/5/add-product/';
const SNACK = { id: 5, meal_type: 'snack', products: [], dishes: [], total_calories: 0 };
const BANANA = { id: 9, name: 'Banana', calories: 89 };

const dialog = page.getByRole('dialog', { name: 'Add product' });
const search = dialog.getByLabelText('Search');
const submit = () => dialog.getByRole('button', { name: 'Add product' }).click();

beforeEach(async () => {
  fakeApi({ [MEALS]: [SNACK], [SEARCH]: { results: [BANANA] } });
  await render(<MemoryRouter><ToastProvider><MealsPage /></ToastProvider></MemoryRouter>);
  await page.getByRole('button', { name: 'Add product to Snack' }).click();
});

test('a found product is added to the meal, and the meal is loaded again', async () => {
  fakeApi({ [ADD]: {} });
  await search.fill('banana');
  await dialog.getByText('Banana').click();
  await dialog.getByLabelText('Grams').fill('120');

  fakeApi({ [MEALS]: [{ ...SNACK, products: [{ id: 9, name: 'Banana', grams: 120, calories: 107 }] }] });
  await submit();

  await expect.element(page.getByText('120 g, 107 kcal')).toBeVisible();
  await expect.element(page.getByText('Banana added.')).toBeVisible();
  await expect.element(dialog).not.toBeInTheDocument();
  expect(requests(ADD).map((r) => r.body)).toEqual([{ product_id: 9, grams: 120 }]);
});

test('nothing is sent without a product and whole grams', async () => {
  await submit();
  await expect.element(dialog.getByText('Pick a product from the list.')).toBeVisible();

  await search.fill('banana');
  await dialog.getByText('Banana').click();
  await dialog.getByLabelText('Grams').fill('1.5');
  await submit();

  await expect.element(dialog.getByText('Grams must be a whole number from 1 to 9999.')).toBeVisible();
  expect(requests(ADD)).toHaveLength(0);
});

test("the server's refusal shows in the window, which stays open", async () => {
  fakeApi({ [ADD]: reply(400, { detail: 'This product is not available.' }) });
  await search.fill('banana');
  await dialog.getByText('Banana').click();
  await submit();

  await expect.element(dialog.getByText('This product is not available.')).toBeVisible();
});

test('a slow answer to an older search does not replace the newer results', async () => {
  const old = later();
  fakeApi({ [SEARCH]: ({ params }) => (params.search === 'app' ? old.promise : { results: [BANANA] }) });
  await search.fill('app');
  await vi.waitFor(() => expect(requests(SEARCH)).toHaveLength(1));
  await search.fill('banana');
  await expect.element(dialog.getByText('Banana')).toBeVisible();

  old.resolve({ results: [{ id: 1, name: 'Apple', calories: 52 }] });
  await new Promise((done) => { setTimeout(done, 100); });

  await expect.element(dialog.getByText('Banana')).toBeVisible();
  expect(dialog.getByText('Apple').elements()).toHaveLength(0);
});
