import { useEffect, useRef, useState } from 'react';
import { metricsApi } from '../../api/metrics';
import { Alert, BodyMap, Button, Drawing, FieldGroup, Spinner, Text, TextField, Window } from '../../ui-kit';
import { fetchLatestValues, latestFieldProps, latestFor } from './latestValues';
import { drawingProps } from './metricDrawings';
import { CATEGORY_LABELS, localToday, metricLabel } from './metricsFormat';

const CATEGORY_ORDER = ['body', 'activity', 'nutrition'];
// Built-in metrics with a drawing, in the order they are shown.
const DAILY_METRICS = ['weight', 'body_fat', 'steps', 'water'];
const BODY_PLACES = ['neck', 'chest', 'waist', 'biceps', 'hips', 'thigh', 'calf'];
const WATER_STEPS = [-250, -100, -50, 50, 100, 250];
const SAVE_DELAY_MS = 1500;

const STATUS = {
  pending: { tone: 'muted', text: 'Saving soon…' },
  saving: { tone: 'system', text: 'Saving…' },
  saved: { tone: 'gold', text: 'All changes saved' },
  error: { tone: 'danger', text: 'Save failed. Change a value to try again.' },
};

const groupByCategory = (types) => CATEGORY_ORDER
  .map((cat) => ({ cat, types: types.filter((t) => (t.category || 'body') === cat) }))
  .filter((g) => g.types.length > 0);

const card = 'grid content-between gap-3 border border-system/16 bg-void/45 p-4';
const cardClasses = {
  default: card,
  steps: `${card} max-lg:col-span-2`,
  water: `${card} col-span-2`,
};

// Only real numbers are sent; empty or invalid fields are left out.
const toMeasurements = (values) => Object.fromEntries(
  Object.entries(values)
    .filter(([, v]) => v !== '' && v != null && Number.isFinite(Number(v)) && Number(v) >= 0)
    .map(([k, v]) => [k, Number(v)]),
);

/** One day's values. Saves by itself 1.5 s after the last change. */
export default function DailyRecord({ types }) {
  const [date, setDate] = useState(localToday);
  const [record, setRecord] = useState({ date: null, failed: false });
  const [values, setValues] = useState({});
  const [latest, setLatest] = useState({});
  const [status, setStatus] = useState(null);
  const pending = useRef(null); // { date, values } waiting to be saved
  const timer = useRef(null);
  const saving = useRef(null); // the last save, so a new day's latest values include it

  const save = async ({ date: d, values: vals }) => {
    setStatus('saving');
    try {
      await metricsApi.update({ date: d, measurements: toMeasurements(vals) });
      // A newer change may be waiting; its own timer will report it.
      setStatus((s) => (pending.current ? s : 'saved'));
    } catch {
      setStatus('error');
    }
  };

  // Saves a waiting change right away (before switching day or leaving the page).
  const flush = () => {
    clearTimeout(timer.current);
    if (pending.current) {
      const p = pending.current;
      pending.current = null;
      saving.current = save(p);
    }
  };

  useEffect(() => () => flush(), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      metricsApi.getOrCreate({ date }),
      Promise.resolve(saving.current).then(() => fetchLatestValues(date)),
    ])
      .then(([res, lastValues]) => {
        if (cancelled) return;
        setValues(res.data?.measurements || {});
        setLatest(lastValues);
        setRecord({ date, failed: false });
      })
      .catch(() => { if (!cancelled) setRecord({ date, failed: true }); });
    return () => { cancelled = true; };
  }, [date]);

  const change = (name, value) => {
    const next = { ...values, [name]: value };
    setValues(next);
    pending.current = { date, values: next };
    setStatus('pending');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  };

  const changeDate = (d) => {
    if (!d || d === date) return;
    flush();
    setStatus(null);
    setDate(d);
  };

  const shown = STATUS[status];

  // Users can name their own metrics, so only the built-in ones get a drawing or a place on the body.
  const builtIn = new Map(types.filter((t) => t.is_system).map((t) => [t.name, t]));
  const daily = DAILY_METRICS.map((name) => builtIn.get(name)).filter(Boolean);
  const body = BODY_PLACES.map((name) => builtIn.get(name)).filter(Boolean);
  const other = types.filter((t) => !daily.includes(t) && !body.includes(t));

  const lastValue = (t) => latestFor(t, values[t.name], latest);

  const metricField = (t) => (
    <TextField
      label={metricLabel(t)}
      type="number"
      min={0}
      step="any"
      value={values[t.name] ?? ''}
      onChange={(e) => change(t.name, e.target.value)}
      {...latestFieldProps(lastValue(t))}
    />
  );

  const waterButtons = (t) => (
    <div role="group" aria-label="Change water" className="grid grid-cols-3 gap-1.5">
      {WATER_STEPS.map((step) => (
        <Button
          key={step}
          size="sm"
          variant="ghost"
          aria-label={`${step > 0 ? 'Add' : 'Remove'} ${Math.abs(step)} ${t.unit} of water`}
          onClick={() => change(t.name, String(Math.max(0, (Number(values[t.name]) || 0) + step)))}
        >
          {step > 0 ? `+${step}` : step}
        </Button>
      ))}
    </div>
  );

  return (
    <div className="grid gap-7">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <TextField
          label="Date"
          type="date"
          value={date}
          onChange={(e) => changeDate(e.target.value)}
          min="2000-01-01"
          max="2099-12-31"
          className="w-full sm:w-48"
        />
        <Text size="sm" tone={shown?.tone ?? 'muted'} role="status" className="sm:pb-2.5">
          {shown?.text ?? 'Values save by themselves a moment after you stop typing.'}
        </Text>
      </div>

      {types.length === 0 ? (
        <Text tone="muted">No measurement types yet. Add some in the Measurement types tab.</Text>
      ) : record.date !== date ? (
        <div className="grid place-items-center py-8"><Spinner label="Loading the day" /></div>
      ) : record.failed ? (
        <Alert>Could not load this day. Please reload the page.</Alert>
      ) : (
        <>
          {daily.length > 0 && (
            <Window title="Every day">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                {daily.map((t) => (
                  <div key={t.id} className={cardClasses[t.name] ?? cardClasses.default}>
                    <Drawing {...drawingProps[t.name](lastValue(t)?.value ?? values[t.name] ?? '')} className="h-26" />
                    {t.name === 'water' ? (
                      <div className="grid items-end gap-x-4 gap-y-3 sm:grid-cols-2">
                        {metricField(t)}
                        {waterButtons(t)}
                      </div>
                    ) : metricField(t)}
                  </div>
                ))}
              </div>
            </Window>
          )}

          {body.length > 0 && (
            <Window variant="main" title="Body measurements">
              <BodyMap items={body.map((t) => ({ place: t.name, field: metricField(t) }))} />
            </Window>
          )}

          {other.length > 0 && (
            <Window title="Other metrics">
              <div className="grid gap-6 md:grid-cols-3">
                {groupByCategory(other).map(({ cat, types: group }) => (
                  <FieldGroup key={cat} legend={CATEGORY_LABELS[cat]} icon={cat} className="grid content-start gap-3">
                    {group.map((t) => (
                      <div key={t.id} className="grid gap-1.5">
                        {metricField(t)}
                        {t.description && <Text tone="muted" size="sm">{t.description}</Text>}
                      </div>
                    ))}
                  </FieldGroup>
                ))}
              </div>
            </Window>
          )}
        </>
      )}
    </div>
  );
}
