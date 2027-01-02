import { beforeEach, expect, test, vi } from 'vitest';
import { renderHook } from 'vitest-browser-react';
import { ToastContext } from '../../contexts/toast';
import { fakeApi, later, reply, requests } from '../../test/fakeApi';
import { useMeasurementSave } from './useMeasurementSave';

const SAVE = 'POST /api/v1/daily-metrics/update';
const DAY = '2027-01-02';
const toast = vi.fn();

const saved = () => requests(SAVE).map((r) => r.body.measurements);
const wait = (ms) => vi.advanceTimersByTimeAsync(ms);
const renderSave = () => renderHook(() => useMeasurementSave(), {
  wrapper: ({ children }) => <ToastContext.Provider value={toast}>{children}</ToastContext.Provider>,
});

beforeEach(() => {
  toast.mockClear();
  vi.useFakeTimers();
});

test('saves once, half a second after the last change', async () => {
  fakeApi({ [SAVE]: {} });
  const { result } = await renderSave();

  result.current.schedule(DAY, { weight: '8' });
  await wait(300);
  result.current.schedule(DAY, { weight: '80' });
  await wait(499);
  expect(saved()).toEqual([]);
  await wait(1);

  expect(saved()).toEqual([{ weight: 80 }]);
  expect(toast.mock.calls).toEqual([['Measurements saved.', 'success', 'measurements']]);
});

test('flush saves a waiting change at once, and only once', async () => {
  fakeApi({ [SAVE]: {} });
  const { result } = await renderSave();

  result.current.schedule(DAY, { weight: '80' });
  await result.current.flush();
  expect(saved()).toEqual([{ weight: 80 }]);

  await wait(1000);
  await result.current.flush();
  expect(saved()).toHaveLength(1);
});

test('a newer save waits for the one before it, and only the last one reports', async () => {
  const first = later();
  fakeApi({ [SAVE]: ({ body }) => (body.measurements.weight === 80 ? first.promise : {}) });
  const { result } = await renderSave();

  result.current.schedule(DAY, { weight: '80' });
  await wait(500);
  result.current.schedule(DAY, { weight: '81' });
  await wait(500);
  expect(saved()).toEqual([{ weight: 80 }]);

  first.resolve({});
  await wait(0);
  expect(saved()).toEqual([{ weight: 80 }, { weight: 81 }]);
  expect(toast).toHaveBeenCalledOnce();
});

test('closing the page saves a waiting change', async () => {
  fakeApi({ [SAVE]: {} });
  const { result, unmount } = await renderSave();

  result.current.schedule(DAY, { weight: '80' });
  await unmount();
  await wait(0);

  expect(saved()).toEqual([{ weight: 80 }]);
});

test('a failed save is reported, and the next one still works', async () => {
  fakeApi({ [SAVE]: reply(500) });
  const { result } = await renderSave();

  result.current.schedule(DAY, { weight: '80' });
  await wait(500);
  expect(toast).toHaveBeenLastCalledWith(expect.stringContaining('Could not save'), 'danger', 'measurements');

  fakeApi({ [SAVE]: {} });
  result.current.schedule(DAY, { weight: '81' });
  await wait(500);
  expect(toast).toHaveBeenLastCalledWith('Measurements saved.', 'success', 'measurements');
});

test('"Saving…" shows only when a save takes longer than a second', async () => {
  const answer = later();
  fakeApi({ [SAVE]: () => answer.promise });
  const { result } = await renderSave();

  result.current.schedule(DAY, { weight: '80' });
  await wait(500 + 999);
  expect(toast).not.toHaveBeenCalled();
  await wait(1);
  expect(toast).toHaveBeenLastCalledWith('Saving…', 'system', 'measurements');

  answer.resolve({});
  await wait(0);
  expect(toast).toHaveBeenLastCalledWith('Measurements saved.', 'success', 'measurements');
});
