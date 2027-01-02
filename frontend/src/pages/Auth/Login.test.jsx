import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import ProtectedRoute from '../../components/common/ProtectedRoute';
import { useAuth } from '../../contexts/auth';
import { AuthProvider } from '../../contexts/AuthContext';
import { fakeApi, reply, requests } from '../../test/fakeApi';
import Login from './Login';

const REFRESH = 'POST /api/v1/token/refresh/';
const LOGIN = 'POST /api/v1/token/';
const ME = 'GET /api/v1/me/';

function Home() {
  const { user, logout } = useAuth();
  return <><p>Hello, {user.username}</p><button onClick={logout}>Log out</button></>;
}

const openApp = () => render(
  <AuthProvider>
    <MemoryRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
      </Routes>
    </MemoryRouter>
  </AuthProvider>,
);

async function logIn(password) {
  await page.getByLabelText('Username').fill('anna');
  await page.getByLabelText('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

test('a visitor without a session logs in and gets the page', async () => {
  fakeApi({ [REFRESH]: reply(401), [LOGIN]: { access: 'token' }, [ME]: { username: 'anna' } });
  await openApp();

  await logIn('right');

  await expect.element(page.getByText('Hello, anna')).toBeVisible();
  expect(requests(LOGIN)[0].body).toEqual({ username: 'anna', password: 'right' });
  expect(requests(ME)[0].token).toBe('Bearer token');
});

test("a wrong password shows the server's message and does not try to refresh", async () => {
  fakeApi({ [REFRESH]: reply(401), [LOGIN]: reply(401, { detail: 'No active account found.' }) });
  await openApp();

  await logIn('wrong');

  await expect.element(page.getByText('No active account found.')).toBeVisible();
  expect(requests(REFRESH)).toHaveLength(1); // only the one when the app opens
});

test('empty fields are reported without a request', async () => {
  fakeApi({ [REFRESH]: reply(401) });
  await openApp();

  await page.getByRole('button', { name: 'Log in' }).click();

  await expect.element(page.getByText('Please fill in all fields.')).toBeVisible();
  expect(requests(LOGIN)).toHaveLength(0);
});

test('a saved session opens the page without a login, and logging out returns to it', async () => {
  fakeApi({ [REFRESH]: { access: 'token' }, [ME]: { username: 'anna' }, 'POST /api/v1/token/logout/': reply(500) });
  await openApp();
  await expect.element(page.getByText('Hello, anna')).toBeVisible();

  await page.getByRole('button', { name: 'Log out' }).click();

  // Also when the server can't be reached.
  await expect.element(page.getByLabelText('Username')).toBeVisible();
  expect(window.__accessToken).toBeNull();
});
