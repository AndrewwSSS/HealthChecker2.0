import { beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { AuthContext } from '../../contexts/auth';
import { ToastProvider } from '../../contexts/ToastContext';
import { fakeApi, requests } from '../../test/fakeApi';
import ProductsPage from './ProductsPage';

const LIST = 'GET /api/v1/products/';
const PRODUCTS = [
  { id: 1, name: 'Apple', calories: 52, proteins: 0, fats: 0, carbohydrates: 14, owner_id: null },
  { id: 2, name: 'Almonds', calories: 579, proteins: 21, fats: 50, carbohydrates: 22, owner_id: null },
];

const header = (name) => page.getByRole('columnheader', { name });
const sortBy = (name) => header(name).getByRole('button').click();
const lastOrdering = () => requests(LIST).at(-1).params.ordering;

beforeEach(async () => {
  fakeApi({ [LIST]: { results: PRODUCTS, count: 100 } });
  await render(
    <AuthContext.Provider value={{ user: { id: 7 } }}>
      <ToastProvider><ProductsPage /></ToastProvider>
    </AuthContext.Provider>,
  );
  await expect.element(page.getByRole('rowheader', { name: 'Almonds' })).toBeVisible();
});

test('numbers sort from the highest first, and a second click turns the order around', async () => {
  await expect.element(header('Name')).toHaveAttribute('aria-sort', 'ascending');

  await sortBy('Kcal');
  await vi.waitFor(() => expect(lastOrdering()).toBe('-calories'));
  await expect.element(header('Kcal')).toHaveAttribute('aria-sort', 'descending');
  await expect.element(header('Name')).not.toHaveAttribute('aria-sort');

  await sortBy('Kcal');
  await vi.waitFor(() => expect(lastOrdering()).toBe('calories'));
  await expect.element(header('Kcal')).toHaveAttribute('aria-sort', 'ascending');
});

test('a new order starts from the first page', async () => {
  await new Promise((done) => { setTimeout(done, 500); }); // the search field sets page 1 when the page opens
  await page.getByRole('button', { name: /next/i }).click();
  await vi.waitFor(() => expect(requests(LIST).at(-1).params.offset).toBeGreaterThan(0));

  await sortBy('Kcal');

  await vi.waitFor(() => expect(requests(LIST).at(-1).params).toMatchObject({ ordering: '-calories', offset: 0 }));
});
