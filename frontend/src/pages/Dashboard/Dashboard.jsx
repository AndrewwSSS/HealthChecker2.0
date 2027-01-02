import { useEffect, useRef, useState } from 'react';
import { mealsApi } from '../../api/meals';
import { goalsApi } from '../../api/goals';
import { trainingsApi } from '../../api/trainings';
import { metricsApi } from '../../api/metrics';
import { localToday, localTodayRange } from '../../utils/dates';
import { dayTotal } from '../../utils/nutrition';
import { formatGoalValue, goalValueText, progressBarProps } from '../Goals/goalFormat';
import { GOAL_ICONS, MEAL_ICONS, TRAINING_ICONS } from '../../utils/typeIcons';
import { fetchLatestValues, latestFieldProps, latestFor } from '../Metrics/latestValues';
import { readMeasurement, toMeasurements } from '../Metrics/measurementInput';
import { drawingProps } from '../Metrics/metricDrawings';
import { metricLabel } from '../Metrics/metricsFormat';
import {
  Button, Chip, Disclosure, Drawing, List, ListRow, ProgressBar, Spinner, StatTile, Text, TextField, TextLink, Window,
} from '../../ui-kit';

const WATER_STEPS = [-250, -100, -50, 50, 100, 250];
// Logged every day, so always visible. The other measurements are in a closed section.
const DAILY_METRICS = ['weight', 'steps', 'water'];
const MACROS = [['Protein', 'proteins', 'egg'], ['Fat', 'fats', 'drop'], ['Carbs', 'carbohydrates', 'wheat']];

const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const METRICS_SAVE_DELAY_MS = 1500;

const SAVE_STATUS = {
  saving: { tone: 'system', text: 'Saving…' },
  saved: { tone: 'gold', text: 'Saved' },
  error: { tone: 'danger', text: 'Save failed' },
};

export default function Dashboard() {
  const [meals, setMeals] = useState([]);
  const [goals, setGoals] = useState([]);
  const [goalStatsMap, setGoalStatsMap] = useState({});
  const [trainings, setTrainings] = useState([]);
  const [todayTrainingsCount, setTodayTrainingsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Metrics state
  const [measurementTypes, setMeasurementTypes] = useState([]);
  const [metricValues, setMetricValues] = useState({});
  const [latestValues, setLatestValues] = useState({});
  const [metricsStatus, setMetricsStatus] = useState('idle'); // 'idle'|'saving'|'saved'|'error'
  const pendingMetrics = useRef(null); // values waiting to be saved
  const metricsTimer = useRef(null);
  // The user's local date when the page opened: everything here, saves included, is for this day.
  const [todayStr] = useState(localToday);

  useEffect(() => {
    const load = async () => {
      try {
        const [mealsRes, goalsRes, goalStatsRes, trainingsRes, todayTrainingsRes, typesRes] = await Promise.allSettled([
          mealsApi.list({ date_from: todayStr, date_to: todayStr }),
          goalsApi.list({ is_active: true }),
          goalsApi.statistics(),
          trainingsApi.list(),
          // Only the count is needed; the server filters by the local day.
          trainingsApi.list({ ...localTodayRange(), limit: 1 }),
          metricsApi.listMeasurementTypes(),
        ]);

        if (mealsRes.status === 'fulfilled') {
          const data = mealsRes.value.data;
          setMeals(Array.isArray(data) ? data : data?.results || []);
        }
        if (goalsRes.status === 'fulfilled') {
          const data = goalsRes.value.data;
          setGoals(Array.isArray(data) ? data : data?.results || []);
        }
        if (goalStatsRes.status === 'fulfilled') {
          const map = {};
          for (const s of (goalStatsRes.value.data.statistics || [])) {
            map[s.goal_id] = s;
          }
          setGoalStatsMap(map);
        }
        if (trainingsRes.status === 'fulfilled') {
          const data = trainingsRes.value.data;
          setTrainings(Array.isArray(data) ? data : data?.results || []);
        }
        if (todayTrainingsRes.status === 'fulfilled') {
          setTodayTrainingsCount(todayTrainingsRes.value.data?.count ?? 0);
        }
        if (typesRes.status === 'fulfilled') {
          const data = typesRes.value.data;
          setMeasurementTypes(Array.isArray(data) ? data : data?.results || []);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [todayStr]);

  // Load today's metrics values once on mount
  useEffect(() => {
    metricsApi.getOrCreate({ date: todayStr })
      .then((res) => setMetricValues(res.data.measurements || {}))
      .catch(() => setMetricValues({}));
    fetchLatestValues(todayStr).then(setLatestValues);
  }, [todayStr]);

  const saveMetrics = async (values) => {
    try {
      await metricsApi.update({ date: todayStr, measurements: toMeasurements(values) });
      // A newer change may be waiting; its own timer will report it.
      if (pendingMetrics.current) return;
      setMetricsStatus('saved');
      setTimeout(() => setMetricsStatus('idle'), 2000);
    } catch {
      setMetricsStatus('error');
      setTimeout(() => setMetricsStatus('idle'), 3000);
    }
  };

  // Saves a waiting change right away (also when leaving the page), like DailyRecord in Metrics.
  const flushMetrics = () => {
    clearTimeout(metricsTimer.current);
    if (pendingMetrics.current) {
      const values = pendingMetrics.current;
      pendingMetrics.current = null;
      saveMetrics(values);
    }
  };

  useEffect(() => () => flushMetrics(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleMetricChange = (name, val) => {
    const next = { ...metricValues, [name]: val };
    setMetricValues(next);
    pendingMetrics.current = next;
    setMetricsStatus('saving');
    clearTimeout(metricsTimer.current);
    metricsTimer.current = setTimeout(flushMetrics, METRICS_SAVE_DELAY_MS);
  };

  if (loading) {
    return (
      <div className="grid place-items-center pt-16">
        <Spinner label="Loading dashboard" />
      </div>
    );
  }

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const status = SAVE_STATUS[metricsStatus];
  const totalCalories = Math.round(dayTotal(meals, 'calories'));
  const calorieGoal = goals.find((g) => g.goal_type === 'calories' && goalStatsMap[g.id]);
  const hasCalorieGoal = goals.some((g) => g.goal_type === 'calories');
  const calorieShare = calorieGoal ? totalCalories / calorieGoal.target_value : 0;
  const isLimit = calorieGoal?.direction === 'limit';

  const dailyTypes = DAILY_METRICS.map((name) => measurementTypes.find((t) => t.name.toLowerCase() === name)).filter(Boolean);
  const otherTypes = measurementTypes.filter((t) => !dailyTypes.includes(t));

  const lastValue = (t) => latestFor(t, metricValues[t.name], latestValues);

  const metricField = (t) => (
    <TextField
      key={t.id}
      label={metricLabel(t)}
      value={metricValues[t.name] ?? ''}
      // onChange is skipped when "-" is deleted, because the input's value is '' before and after.
      onInput={(e) => handleMetricChange(t.name, readMeasurement(e.currentTarget))}
      type="number"
      min={0}
      step="any"
      {...latestFieldProps(lastValue(t))}
    />
  );
  const water = dailyTypes.find((t) => t.name.toLowerCase() === 'water');

  return (
    <div className="grid gap-7">
      <h1 className="sr-only">Dashboard</h1>

      <Window variant="main" tag="Status" tagIcon="none">
        {/* On phones the numbers come before the buttons; from sm the buttons sit next to the date. */}
        <div className="grid gap-5 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <p className="text-frost">{today}</p>
            <Text tone="muted" size="sm">{plural(meals.length, 'meal')}, {plural(todayTrainingsCount, 'training')} today</Text>
          </div>

          <div className="grid grid-cols-3 items-end gap-x-4 gap-y-4 sm:col-span-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
            <StatTile
              plain
              icon="flame"
              value={totalCalories.toLocaleString('en-US')}
              unit={calorieGoal ? `/ ${formatGoalValue(calorieGoal.target_value, 'calories')} kcal` : 'kcal'}
              label="Calories"
              className="max-lg:col-span-3"
            />
            {MACROS.map(([label, nutrient, icon]) => (
              <StatTile
                key={nutrient}
                plain
                size="md"
                icon={icon}
                value={Math.round(dayTotal(meals, nutrient))}
                unit="g"
                label={label}
                className="border-l border-system/16 pl-3 sm:pl-5 max-lg:nth-2:border-l-0 max-lg:nth-2:pl-0"
              />
            ))}
          </div>

          {calorieGoal && (
            <ProgressBar
              label={isLimit ? 'Daily limit used' : calorieGoal.name}
              value={calorieShare}
              valueText={`${Math.round(calorieShare * 100)}%`}
              tone={isLimit && calorieShare > 1 ? 'danger' : 'system'}
              className="sm:col-span-2"
            />
          )}
          {!hasCalorieGoal && (
            <Text size="sm" className="sm:col-span-2"><TextLink to="/goals">Set a daily calorie goal</TextLink></Text>
          )}

          <div className="flex flex-wrap gap-3 sm:col-start-2 sm:row-start-1">
            <Button to="/meals" state={{ create: true }} className="flex-auto sm:flex-none">Add meal</Button>
            <Button to="/trainings" state={{ create: true }} variant="ghost" className="flex-auto sm:flex-none">Log training</Button>
          </div>
        </div>
      </Window>

      <div className="grid items-start gap-7 lg:grid-cols-2">
        <div className="grid grid-cols-1 gap-7">
          <Window
            title="Today's metrics"
            action={
              <span className="flex items-center gap-3">
                {status && <Text as="span" size="sm" tone={status.tone} role="status">{status.text}</Text>}
                <TextLink to="/metrics">Manage</TextLink>
              </span>
            }
          >
            {measurementTypes.length === 0 ? (
              <Text tone="muted">
                No measurement types yet. <TextLink to="/metrics">Create some</TextLink>
              </Text>
            ) : (
              <div className="grid gap-4">
                <div className="grid grid-cols-3 gap-3 sm:gap-4">
                  {dailyTypes.map((t) => (
                    <div key={t.id} className="grid content-between gap-2">
                      <Drawing {...drawingProps[t.name.toLowerCase()](lastValue(t)?.value ?? metricValues[t.name] ?? '')} className="h-16 sm:h-20" />
                      {metricField(t)}
                    </div>
                  ))}
                </div>
                {water && (
                  <div role="group" aria-label="Change water" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {WATER_STEPS.map((step) => (
                      <Button
                        key={step}
                        size="sm"
                        variant="ghost"
                        aria-label={`${step > 0 ? 'Add' : 'Remove'} ${Math.abs(step)} ${water.unit} of water`}
                        onClick={() => handleMetricChange(
                          water.name,
                          String(Math.max(0, (Number(metricValues[water.name]) || 0) + step))
                        )}
                      >
                        {step > 0 ? `+${step}` : step}
                      </Button>
                    ))}
                  </div>
                )}
                {otherTypes.length > 0 && (
                  <Disclosure label={`More measurements (${otherTypes.length})`}>
                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">{otherTypes.map(metricField)}</div>
                  </Disclosure>
                )}
              </div>
            )}
          </Window>

          <Window title="Today's meals" action={<TextLink to="/meals">View all</TextLink>}>
            {meals.length === 0 ? (
              <Text tone="muted">No meals logged today.</Text>
            ) : (
              <List>
                {meals.map((m) => (
                  <ListRow
                    key={m.id}
                    icon={MEAL_ICONS[m.meal_type]}
                    title={capitalize(m.meal_type)}
                    subtitle={plural((m.products?.length || 0) + (m.dishes?.length || 0), 'item')}
                    aside={<Chip tone="system">{Math.round((m.total_calories || 0) + (m.ai_calories || 0))} kcal</Chip>}
                  />
                ))}
              </List>
            )}
          </Window>
        </div>

        <div className="grid grid-cols-1 gap-7">
          <Window title="Active goals" action={<TextLink to="/goals">View all</TextLink>}>
            {goals.length === 0 ? (
              <Text tone="muted">No active goals.</Text>
            ) : (
              <div className="grid gap-3.5">
                {goals.map((g) => (
                  <ProgressBar
                    key={g.id}
                    icon={GOAL_ICONS[g.goal_type]}
                    label={g.name}
                    {...progressBarProps(goalStatsMap[g.id])}
                    valueText={goalValueText(g, goalStatsMap[g.id])}
                  />
                ))}
              </div>
            )}
          </Window>

          <Window title="Recent trainings" action={<TextLink to="/trainings">View all</TextLink>}>
            {trainings.length === 0 ? (
              <Text tone="muted">No trainings logged yet.</Text>
            ) : (
              <List>
                {trainings.slice(0, 5).map((t) => (
                  <ListRow
                    key={t.id}
                    icon={TRAINING_ICONS[t.training_type]}
                    title={capitalize(t.training_type)}
                    subtitle={t.started_at && new Date(t.started_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    aside={t.duration_minutes != null && <Text as="span" size="sm" tone="muted">{t.duration_minutes} min</Text>}
                  />
                ))}
              </List>
            )}
          </Window>
        </div>
      </div>
    </div>
  );
}
