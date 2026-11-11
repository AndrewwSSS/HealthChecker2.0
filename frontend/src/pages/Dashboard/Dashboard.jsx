import { useEffect, useRef, useState } from 'react';
import { mealsApi } from '../../api/meals';
import { goalsApi } from '../../api/goals';
import { trainingsApi } from '../../api/trainings';
import { metricsApi } from '../../api/metrics';
import { localToday, localTodayRange } from '../../utils/dates';
import {
  Button, Chip, FieldGroup, List, ListRow, ProgressBar, Spinner, StatTile, Text, TextField, TextLink, Tile, Window,
} from '../../ui-kit';

const CATEGORY_ORDER = ['body', 'activity', 'nutrition'];
const CATEGORY_LABELS = { body: 'Body', activity: 'Activity', nutrition: 'Nutrition' };
const WATER_STEPS = [-250, -100, -50, 50, 100, 250];

function groupByCategory(types) {
  const map = {};
  for (const t of types) {
    const cat = t.category || 'body';
    if (!map[cat]) map[cat] = [];
    map[cat].push(t);
  }
  return CATEGORY_ORDER.filter((c) => map[c]).map((c) => ({ cat: c, types: map[c] }));
}

const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const mealCalories = (m) => Math.round((m.total_calories || 0) + (m.ai_calories || 0));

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
            map[s.goal_id] = s.actual_value;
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
  }, [todayStr]);

  const saveMetrics = async (values) => {
    const measurements = {};
    Object.entries(values).forEach(([k, v]) => {
      if (v !== '' && v !== undefined && !isNaN(Number(v))) measurements[k] = Number(v);
    });
    try {
      await metricsApi.update({ date: todayStr, measurements });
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

  const totalCalories = meals.reduce((sum, m) => sum + mealCalories(m), 0);

  if (loading) {
    return (
      <div className="grid place-items-center pt-16">
        <Spinner label="Loading dashboard" />
      </div>
    );
  }

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const status = SAVE_STATUS[metricsStatus];

  return (
    <div className="grid gap-7">
      <h1 className="sr-only">Dashboard</h1>

      <Window variant="float" tag="Status" tagIcon="none" description={today} centered>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatTile value={totalCalories.toLocaleString('en-US')} unit="kcal" label="Today's calories" to="/meals" />
          <StatTile value={meals.length} label="Meals today" to="/meals" />
          <StatTile value={todayTrainingsCount} label="Trainings today" to="/trainings" />
          <StatTile value={goals.length} label="Active goals" to="/goals" />
        </div>
      </Window>

      <div className="grid items-start gap-7 md:grid-cols-2">
        <Window title="Today's meals" action={<TextLink to="/meals">View all</TextLink>}>
          {meals.length === 0 ? (
            <Text tone="muted">No meals logged today.</Text>
          ) : (
            <List>
              {meals.map((m) => (
                <ListRow
                  key={m.id}
                  title={capitalize(m.meal_type)}
                  subtitle={`${(m.products?.length || 0) + (m.dishes?.length || 0)} items`}
                  aside={<Chip tone="system">{mealCalories(m)} kcal</Chip>}
                />
              ))}
            </List>
          )}
        </Window>

        <Window title="Active goals" action={<TextLink to="/goals">View all</TextLink>}>
          {goals.length === 0 ? (
            <Text tone="muted">No active goals.</Text>
          ) : (
            <div className="grid gap-3.5">
              {goals.slice(0, 4).map((g) => (
                <ProgressBar
                  key={g.id}
                  label={g.name}
                  value={g.target_value > 0 ? (goalStatsMap[g.id] ?? 0) / g.target_value : 0}
                />
              ))}
            </div>
          )}
        </Window>
      </div>

      <Window title="Recent trainings" action={<TextLink to="/trainings">View all</TextLink>}>
        {trainings.length === 0 ? (
          <Text tone="muted">No trainings logged yet.</Text>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {trainings.slice(0, 5).map((t) => (
              <Tile
                key={t.id}
                to="/trainings"
                title={capitalize(t.training_type)}
                subtitle={[
                  t.started_at && new Date(t.started_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                  `${t.duration_minutes ?? '?'} min`,
                ].filter(Boolean).join(', ')}
              />
            ))}
          </div>
        )}
      </Window>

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
          <div className="grid gap-6 md:grid-cols-3">
            {groupByCategory(measurementTypes).map(({ cat, types }) => (
              <FieldGroup key={cat} legend={CATEGORY_LABELS[cat] || capitalize(cat)} className="grid gap-3">
                {types.map((t) => (
                  <div key={t.id} className="grid gap-1.5">
                    <TextField
                      label={`${t.name} (${t.unit})`}
                      value={metricValues[t.name] ?? ''}
                      onChange={(e) => handleMetricChange(t.name, e.target.value)}
                      type="number"
                      min={0}
                      step="any"
                    />
                    {t.name.toLowerCase() === 'water' && (
                      <div className="flex flex-wrap gap-1.5">
                        {WATER_STEPS.map((step) => (
                          <Button
                            key={step}
                            size="sm"
                            variant="ghost"
                            aria-label={`${step > 0 ? 'Add' : 'Remove'} ${Math.abs(step)} ${t.unit} of water`}
                            onClick={() => handleMetricChange(
                              t.name,
                              String(Math.max(0, (Number(metricValues[t.name]) || 0) + step))
                            )}
                          >
                            {step > 0 ? `+${step}` : step}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </FieldGroup>
            ))}
          </div>
        )}
      </Window>
    </div>
  );
}
