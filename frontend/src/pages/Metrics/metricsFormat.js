export const CATEGORY_LABELS = { body: 'Body', activity: 'Activity', nutrition: 'Nutrition' };

// Today in the user's time zone, as YYYY-MM-DD.
export const localToday = () => new Date().toLocaleDateString('en-CA');

/** YYYY-MM-DD for the local day `days` before today. */
export function localDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toLocaleDateString('en-CA');
}

// "2026-11-10" → "Nov 10" (read as a calendar date, so no time-zone shift).
export const shortDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export const formatValue = (n) => (n == null ? '–' : Number(n).toLocaleString('en-US', { maximumFractionDigits: 1 }));
