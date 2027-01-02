import { beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { renderHook } from 'vitest-browser-react';
import { useToast } from './toast';
import { ToastProvider } from './ToastContext';

const FADE_MS = 200;
const shown = (text) => page.getByText(text).elements().length;

let toast;
let wait;

beforeEach(async () => {
  vi.useFakeTimers();
  const { result, act } = await renderHook(() => useToast(), { wrapper: ToastProvider });
  toast = (...args) => act(() => result.current(...args));
  wait = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));
});

test.each([['success', 1750], ['danger', 3500]])('a %s message leaves after %i ms', async (tone, ms) => {
  await toast('Done.', tone);
  await wait(ms + FADE_MS - 1);
  expect(shown('Done.')).toBe(1);

  await wait(1);
  expect(shown('Done.')).toBe(0);
});

test('messages with the same key share one box, and "Saving…" waits for its result', async () => {
  await toast('Saving…', 'system', 'save');
  await wait(10_000);
  expect(shown('Saving…')).toBe(1);

  await toast('Saved.', 'success', 'save');
  expect(shown('Saving…')).toBe(0);
  expect(shown('Saved.')).toBe(1);

  // A repeated message starts its time again.
  await wait(1000);
  await toast('Saved.', 'success', 'save');
  await wait(1000);
  expect(shown('Saved.')).toBe(1);
  await wait(750 + FADE_MS);
  expect(shown('Saved.')).toBe(0);
});
