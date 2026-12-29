// Goal labels and status colours, shared by the Goals page and the Dashboard.
// Progress and status come from the backend (goal statistics); nothing is computed here.

export const GOAL_TYPE_UNITS = {
  weight: 'kg', steps: 'steps', water: 'ml',
  carbohydrates: 'g', protein: 'g', fats: 'g', calories: 'kcal',
};

export const DIRECTION_OPTIONS = [
  { value: 'increase', label: 'Reach at least' },
  { value: 'decrease', label: 'Get down to' },
  { value: 'limit', label: 'Stay under each day' },
];

export const DIRECTION_CHIPS = { increase: 'At least', decrease: 'Down to', limit: 'Daily limit' };

/** A goal value for display: weight with one decimal, everything else whole. */
export const formatGoalValue = (n, goalType) =>
  Number(n).toLocaleString('en-US', { maximumFractionDigits: goalType === 'weight' ? 1 : 0 });

/** The direction the form suggests when a goal type is picked. */
export const suggestedDirection = (goalType) => {
  if (goalType === 'weight') return 'decrease';
  if (['calories', 'fats', 'carbohydrates'].includes(goalType)) return 'limit';
  return 'increase';
};

/** Colour for a goal status: gold when achieved, red when over a limit. */
export const statusTone = (status) => {
  if (status === 'achieved') return 'gold';
  if (status === 'over_limit') return 'danger';
  return 'system';
};

/** Props for the kit's ProgressBar from one statistics entry (may be missing). */
export const progressBarProps = (stat) => {
  const percent = stat?.progress_percent ?? 0;
  let valueText; // the bar's own text, which stops at 100%
  if (stat?.status === 'no_data') valueText = 'No data';
  else if (percent > 100) valueText = `${Math.round(percent)}%`; // e.g. 120% of a limit
  return { value: percent / 100, tone: statusTone(stat?.status), valueText };
};

/** Where a goal stands, e.g. "82.5 → 78 kg" on the way down or "6,200 / 10,000 steps". */
export const goalValueText = (goal, stat) => {
  if (stat?.actual_value == null) return 'No data';
  const [now, target] = [stat.actual_value, goal.target_value].map((n) => formatGoalValue(n, goal.goal_type));
  return `${now} ${goal.direction === 'decrease' ? '→' : '/'} ${target} ${GOAL_TYPE_UNITS[goal.goal_type] || ''}`;
};
