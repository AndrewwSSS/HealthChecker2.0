import { useCallback, useEffect, useRef } from 'react';
import { metricsApi } from '../../api/metrics';
import { useToast } from '../../contexts/toast';
import { toMeasurements } from './measurementInput';

const SAVE_DELAY_MS = 500;
const SLOW_SAVE_MS = 1000;
const TOAST_KEY = 'measurements'; // one pop-up for all saves

/**
 * Saves a day's field values by itself, a moment after the last change or when the page closes,
 * and shows the result as a pop-up.
 * - schedule(date, values): saves after a short pause; a newer call replaces a waiting one.
 * - flush(): saves a waiting change now. The promise resolves when all saves have finished, also failed ones.
 */
export function useMeasurementSave() {
  const toast = useToast();
  const pending = useRef(null);
  const timer = useRef(null);
  const queue = useRef(Promise.resolve());

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (!pending.current) return queue.current;

    const { date, values } = pending.current;
    pending.current = null;
    // One at a time: requests sent together may arrive in another order, and an older value would win.
    const save = queue.current.then(async () => {
      const slow = setTimeout(() => toast('Saving…', 'system', TOAST_KEY), SLOW_SAVE_MS);
      let result = ['Measurements saved.', 'success'];
      try {
        await metricsApi.update({ date, measurements: toMeasurements(values) });
      } catch {
        result = ['Could not save the measurements. Change a value to try again.', 'danger'];
      }
      clearTimeout(slow);
      // A newer change reports its own result.
      if (!pending.current && queue.current === save) toast(...result, TOAST_KEY);
    });
    queue.current = save;
    return save;
  }, [toast]);

  const schedule = (date, values) => {
    pending.current = { date, values };
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  };

  useEffect(() => () => { flush(); }, [flush]);

  return { schedule, flush };
}
