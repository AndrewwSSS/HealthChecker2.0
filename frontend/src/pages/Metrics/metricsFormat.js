export const CATEGORY_LABELS = { body: 'Body', activity: 'Activity', nutrition: 'Nutrition' };

/** "body_fat" → "Body fat". */
export function metricName(name) {
  const text = name.replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "body_fat", "%" → "Body fat (%)". The unit is left out when it repeats the name ("Steps"). */
export function metricLabel({ name, unit }) {
  const label = metricName(name);
  return unit.toLowerCase() === name.toLowerCase() ? label : `${label} (${unit})`;
}

export { localToday } from '../../utils/dates';

/** YYYY-MM-DD for the local day `days` before today. */
export function localDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toLocaleDateString('en-CA');
}

// "2026-11-10" → "Nov 10" (read as a calendar date, so no time-zone shift).
export const shortDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export const formatValue = (n) => (n == null ? '–' : Number(n).toLocaleString('en-US', { maximumFractionDigits: 1 }));
