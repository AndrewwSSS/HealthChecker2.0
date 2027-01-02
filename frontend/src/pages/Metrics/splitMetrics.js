const BODY_PLACES = ['neck', 'chest', 'waist', 'biceps', 'hips', 'thigh', 'calf'];

/**
 * Metrics by where a page shows them: the daily ones in the given order, those with a place on the body, and the rest.
 * Users can name their own metrics, so only the built-in ones can be daily or on the body.
 */
export function splitMetrics(types, dailyNames) {
  const builtIn = new Map(types.filter((t) => t.is_system).map((t) => [t.name, t]));
  const pick = (names) => names.map((name) => builtIn.get(name)).filter(Boolean);
  const daily = pick(dailyNames);
  const body = pick(BODY_PLACES);
  return { daily, body, other: types.filter((t) => !daily.includes(t) && !body.includes(t)) };
}
