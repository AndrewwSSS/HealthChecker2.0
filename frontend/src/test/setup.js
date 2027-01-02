import { afterEach, expect, vi } from 'vitest';
import '../ui-kit/theme.css';
import { resetFakeApi, unexpectedRequests } from './fakeApi';

afterEach(() => {
  vi.useRealTimers();
  window.__accessToken = null;
  const unexpected = unexpectedRequests();
  resetFakeApi();
  expect(unexpected, 'requests without a fake answer').toEqual([]);
});
