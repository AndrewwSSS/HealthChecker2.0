import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fakeApi, later, reply, requests } from '../test/fakeApi';
import api from './client';

const REFRESH = 'POST /api/v1/token/refresh/';
const onLogout = vi.fn();

// Accepts only the new token, like the server after the old one has expired.
const needsNewToken = ({ token }) => (token === 'Bearer new' ? 'data' : reply(401));

beforeEach(() => {
  onLogout.mockClear();
  window.__accessToken = 'old';
  window.addEventListener('auth:logout', onLogout);
});
afterEach(() => window.removeEventListener('auth:logout', onLogout));

describe('expired access token', () => {
  test('requests that fail together share one refresh and are repeated with the new token', async () => {
    const refresh = later();
    fakeApi({ 'GET /a': needsNewToken, 'GET /b': needsNewToken, [REFRESH]: () => refresh.promise });

    const both = Promise.all([api.get('/a'), api.get('/b')]);
    await vi.waitFor(() => expect(requests(REFRESH)).toHaveLength(1));
    refresh.resolve({ access: 'new' });

    expect((await both).map((r) => r.data)).toEqual(['data', 'data']);
    expect(requests(REFRESH)).toHaveLength(1);
    expect(window.__accessToken).toBe('new');
    expect(onLogout).not.toHaveBeenCalled();
  });

  test('a failed refresh ends the session', async () => {
    fakeApi({ 'GET /a': reply(401), [REFRESH]: reply(401) });

    await expect(api.get('/a')).rejects.toThrow();

    expect(window.__accessToken).toBeNull();
    expect(onLogout).toHaveBeenCalledOnce();
  });

  test('a request that is still refused after the refresh is not repeated forever', async () => {
    fakeApi({ 'GET /a': reply(401), [REFRESH]: { access: 'new' } });

    await expect(api.get('/a')).rejects.toMatchObject({ response: { status: 401 } });

    expect(requests('GET /a')).toHaveLength(2);
    expect(requests(REFRESH)).toHaveLength(1);
  });
});

test('other errors do not refresh the token', async () => {
  fakeApi({ 'GET /a': reply(403) });

  await expect(api.get('/a')).rejects.toMatchObject({ response: { status: 403 } });

  expect(requests(REFRESH)).toHaveLength(0);
});
