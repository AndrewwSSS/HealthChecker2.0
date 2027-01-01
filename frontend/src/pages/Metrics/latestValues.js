import { metricsApi } from '../../api/metrics';
import { formatValue } from './metricsFormat';

const RECENT_DAYS = 300;

/** The last values before a day, by metric name: { waist: { value, date } }. Empty when they can't be loaded. */
export async function fetchLatestValues(before) {
  try {
    const res = await metricsApi.latest({ before });
    return Object.fromEntries(res.data.map(({ name, value, date }) => [name, { value, date }]));
  } catch {
    return {}; // only a help for the eye, so the day's own values still show
  }
}

/** The last value to show in an empty field. Steps and water start from zero every day, so they have none. */
export const latestFor = (type, value, latest) =>
  (type.category === 'body' && (value == null || value === '') ? latest[type.name] : undefined);

// "Dec 28", or "Dec 2025" for an old one.
const latestDate = (date) => {
  const d = new Date(`${date}T00:00:00`);
  const isRecent = Date.now() - d.getTime() < RECENT_DAYS * 24 * 60 * 60 * 1000;
  return d.toLocaleDateString('en-US', isRecent ? { month: 'short', day: 'numeric' } : { month: 'short', year: 'numeric' });
};

/** TextField props for the last value: grey text in the field and its date under it. It is never saved. */
export const latestFieldProps = (last) => ({
  placeholder: last && formatValue(last.value),
  hint: last ? latestDate(last.date) : '',
  hintLabel: 'Last value from',
});
