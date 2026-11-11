// Dates in the user's own time zone. Call these when needed, not once at module
// load, so a page left open past midnight still gets the right day.

/** Today as "YYYY-MM-DD" in the user's time zone. */
export const localToday = () => new Date().toLocaleDateString('en-CA');

/** Start and end of the user's local today, as ISO times for the API. */
export function localTodayRange() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { started_from: start.toISOString(), started_to: end.toISOString() };
}
