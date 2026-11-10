export const TRAINING_TYPES = ['power', 'running', 'walking', 'cycling', 'swimming', 'yoga', 'other'];

export const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

const pad = (n) => String(n).padStart(2, '0');

/** A Date as "YYYY-MM-DDTHH:mm" in the user's time zone, for <input type="datetime-local">. */
export function toLocalInput(date = new Date()) {
  const d = new Date(date);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Start and end of the user's local today, as ISO times for the API. */
export function localTodayRange() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { started_from: start.toISOString(), started_to: end.toISOString() };
}

/** "Tue, Nov 10, 18:30" in the user's time zone. */
export const formatStart = (iso) =>
  (iso
    ? new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    : '');

/** "60 kg × 10", "12 reps", "45 s", or "Empty set". */
export function setLabel(set) {
  const parts = [];
  if (set.weight != null) parts.push(`${Number(set.weight)} kg`);
  if (set.reps != null) parts.push(set.weight != null ? `× ${set.reps}` : `${set.reps} reps`);
  if (set.duration_seconds != null) parts.push(`${set.duration_seconds} s`);
  return parts.join(' ') || 'Empty set';
}
