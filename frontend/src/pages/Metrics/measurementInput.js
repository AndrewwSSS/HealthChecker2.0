/**
 * The text of a number input, or undefined while it holds something that is not a number ("-", "1e").
 * The browser reports '' for both an empty field and such text, and only the empty one clears a value.
 */
export const readMeasurement = (input) => (input.validity.badInput ? undefined : input.value);

/** Field values as the API expects them: a number is saved, null deletes, a left out name changes nothing. */
export function toMeasurements(values) {
  const measurements = {};
  Object.entries(values).forEach(([name, value]) => {
    if (value === '') measurements[name] = null;
    else if (value != null && Number.isFinite(Number(value)) && Number(value) >= 0) measurements[name] = Number(value);
  });
  return measurements;
}
