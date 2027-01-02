import { useCallback, useEffect, useRef, useState } from 'react';
import { metricsApi } from '../../api/metrics';
import { toMeasurements } from './measurementInput';

const SAVE_DELAY_MS = 500;

/**
 * Saves a day's field values by itself, a moment after the last change or when the page closes.
 * - status: null | 'pending' | 'saving' | 'saved' | 'error'; clearStatus() makes it null.
 * - schedule(date, values): saves after a short pause; a newer call replaces a waiting one.
 * - flush(): saves a waiting change now. The promise resolves when all saves have finished, also failed ones.
 */
export function useMeasurementSave() {
  const [status, setStatus] = useState(null);
  const pending = useRef(null);
  const timer = useRef(null);
  const queue = useRef(Promise.resolve());

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (!pending.current) return queue.current;

    const { date, values } = pending.current;
    pending.current = null;
    setStatus('saving');
    // One at a time: requests sent together may arrive in another order, and an older value would win.
    const save = queue.current.then(async () => {
      let result = 'saved';
      try {
        await metricsApi.update({ date, measurements: toMeasurements(values) });
      } catch {
        result = 'error';
      }
      // A newer change reports its own result.
      if (!pending.current && queue.current === save) setStatus(result);
    });
    queue.current = save;
    return save;
  }, []);

  const schedule = (date, values) => {
    pending.current = { date, values };
    setStatus('pending');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  };

  const clearStatus = useCallback(() => setStatus(null), []);

  useEffect(() => () => { flush(); }, [flush]);

  return { status, clearStatus, schedule, flush };
}
