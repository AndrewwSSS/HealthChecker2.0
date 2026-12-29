import { useEffect, useRef, useState } from 'react';
import { metricsApi } from '../../api/metrics';
import { Alert, Button, FieldGroup, Spinner, Text, TextField, Window } from '../../ui-kit';
import { CATEGORY_LABELS, localToday, metricLabel } from './metricsFormat';

const CATEGORY_ORDER = ['body', 'activity', 'nutrition'];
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
  const [status, setStatus] = useState(null);
  const pending = useRef(null); // { date, values } waiting to be saved
  const timer = useRef(null);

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
      save(p);
    }
  };

  useEffect(() => () => flush(), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let cancelled = false;
    metricsApi.getOrCreate({ date })
      .then((res) => {
        if (cancelled) return;
        setValues(res.data?.measurements || {});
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

  return (
    <Window
      title="Daily record"
      description="Values save by themselves a moment after you stop typing."
      action={shown && <Text as="span" size="sm" tone={shown.tone} role="status">{shown.text}</Text>}
    >
      <TextField
        label="Date"
        type="date"
        value={date}
        onChange={(e) => changeDate(e.target.value)}
        min="2000-01-01"
        max="2099-12-31"
        className="mb-6 w-full sm:w-48"
      />

      {types.length === 0 ? (
        <Text tone="muted">No measurement types yet. Add some in the Measurement types tab.</Text>
      ) : record.date !== date ? (
        <div className="grid place-items-center py-8"><Spinner label="Loading the day" /></div>
      ) : record.failed ? (
        <Alert>Could not load this day. Please reload the page.</Alert>
      ) : (
        <div className="grid gap-6 md:grid-cols-3">
          {groupByCategory(types).map(({ cat, types: group }) => (
            <FieldGroup key={cat} legend={CATEGORY_LABELS[cat]} className="grid content-start gap-3">
              {group.map((t) => (
                <div key={t.id} className="grid gap-1.5">
                  <TextField
                    label={metricLabel(t)}
                    type="number"
                    min={0}
                    step="any"
                    value={values[t.name] ?? ''}
                    onChange={(e) => change(t.name, e.target.value)}
                  />
                  {t.description && <Text tone="muted" size="sm">{t.description}</Text>}
                  {t.name.toLowerCase() === 'water' && (
                    <div className="flex flex-wrap gap-1.5">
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
                  )}
                </div>
              ))}
            </FieldGroup>
          ))}
        </div>
      )}
    </Window>
  );
}
