import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { goalsApi } from '../../api/goals';
import { metricsApi } from '../../api/metrics';
import { localToday } from '../../utils/dates';
import { apiErrorMessage } from '../../utils/apiErrors';
import { GOAL_ICONS } from '../../utils/typeIcons';
import { useToast } from '../../contexts/toast';
import {
  ActionMenu, Alert, Button, Chip, ConfirmDialog, Dialog, PageTitle, ProgressBar, SegmentedControl, Select, Spinner,
  StatTile, StatusRibbon, Text, TextField, Window,
} from '../../ui-kit';
import {
  DIRECTION_CHIPS, DIRECTION_OPTIONS, GOAL_TYPE_UNITS, formatGoalValue, progressBarProps, statusTone,
  suggestedDirection,
} from './goalFormat';

const GOAL_TYPES = ['weight', 'steps', 'water', 'carbohydrates', 'protein', 'fats', 'calories'];

const emptyForm = () => ({
  name: '', goal_type: 'weight', direction: suggestedDirection('weight'),
  target_value: '', start_value: '',
  start_date: localToday(),
  end_date: '',
});

const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

// "2026-12-31" → "Dec 31, 2026" (read as a calendar date, so no time-zone shift).
const formatDate = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const isNumber = (v) => v !== '' && Number.isFinite(Number(v));

/** Errors by field name; empty when the form is fine. Keys are in the order of the fields. */
function validate(form) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Enter a name for the goal.';
  if (form.direction === 'decrease') {
    if (!isNumber(form.start_value)) errors.start_value = 'Enter a number.';
    else if (isNumber(form.target_value) && Number(form.start_value) <= Number(form.target_value)) {
      errors.start_value = 'Must be higher than the target.';
    }
  }
  if (!isNumber(form.target_value)) errors.target_value = 'Enter a number.';
  return errors;
}

const TYPE_FILTER_OPTIONS = [
  { value: '', label: 'All types' },
  ...GOAL_TYPES.map((t) => ({ value: t, label: capitalize(t) })),
];

const STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Completed' },
];

const TYPE_FORM_OPTIONS = GOAL_TYPES.map((t) => ({ value: t, label: `${capitalize(t)} (${GOAL_TYPE_UNITS[t]})` }));

// The year before today, as "YYYY-MM-DD": how far back to look for the latest weight.
const oneYearAgo = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 1);
  return d.toLocaleDateString('en-CA');
};

/** The user's latest recorded weight (within a year), or null. */
async function fetchLatestWeight() {
  const typesRes = await metricsApi.listMeasurementTypes();
  const types = Array.isArray(typesRes.data) ? typesRes.data : typesRes.data?.results || [];
  const weight = types.find((t) => t.name === 'weight');
  if (!weight) return null;
  const res = await metricsApi.analytics({ measurement_type_id: weight.id, date_from: oneYearAgo() });
  return res.data?.latest ?? null;
}

// `stat` is this goal's entry from the statistics API, missing for goals that
// aren't running today (ended or not started yet).
function GoalCard({ goal, stat, onEdit, onDelete }) {
  const unit = GOAL_TYPE_UNITS[goal.goal_type] || '';
  const status = stat?.status;
  const tone = statusTone(status);
  const current = stat?.actual_value;
  const showsPath = goal.direction === 'decrease' && goal.start_value != null;

  return (
    <Window title={goal.name} icon={GOAL_ICONS[goal.goal_type]}>
      {status === 'achieved' && <StatusRibbon>Achieved</StatusRibbon>}
      {status === 'over_limit' && <StatusRibbon tone="danger">Over limit</StatusRibbon>}

      <div className="flex flex-wrap gap-2">
        <Chip tone={tone}>{capitalize(goal.goal_type)}</Chip>
        <Chip>{DIRECTION_CHIPS[goal.direction]}</Chip>
        {goal.end_date && <Chip>Until {formatDate(goal.end_date)}</Chip>}
      </div>

      {showsPath ? (
        // Where you are now and where you are going, "82.5 → 78 kg"; the start is under the bar.
        <StatTile
          plain
          value={current == null ? '-' : formatGoalValue(current, goal.goal_type)}
          target={formatGoalValue(goal.target_value, goal.goal_type)}
          unit={unit}
          className="mt-3"
        />
      ) : (
        <StatTile
          plain
          value={current == null ? '—' : formatGoalValue(current, goal.goal_type)}
          unit={`/ ${formatGoalValue(goal.target_value, goal.goal_type)} ${unit}`}
          className="mt-3"
        />
      )}
      <ProgressBar
        label={goal.direction === 'limit' ? 'Limit used today' : 'Progress'}
        {...progressBarProps(stat)}
        className="mt-2"
      />
      {showsPath && (
        <div className="mt-1 flex justify-between gap-3 text-sm text-mist tabular-nums">
          <span>{current == null ? 'Nothing recorded yet' : `From ${formatGoalValue(goal.start_value, goal.goal_type)} ${unit}`}</span>
          {current != null && (
            <span>
              {current <= goal.target_value
                ? 'Target reached'
                : `${formatGoalValue(current - goal.target_value, goal.goal_type)} ${unit} to go`}
            </span>
          )}
        </div>
      )}

      <Text tone="muted" size="sm" className="mt-3">Started {formatDate(goal.start_date)}</Text>

      <div className="mt-4 flex justify-between gap-2">
        <Button size="sm" variant="ghost" onClick={() => onEdit(goal)} aria-label={`Edit ${goal.name}`}>
          Edit
        </Button>
        <ActionMenu
          label={`More actions for ${goal.name}`}
          items={[{ label: 'Delete', tone: 'danger', onSelect: () => onDelete(goal) }]}
        />
      </div>
    </Window>
  );
}

export default function GoalsPage() {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('');
  const [filterActive, setFilterActive] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const toast = useToast();

  const [statsMap, setStatsMap] = useState({});

  const [reload, setReload] = useState(0);

  useEffect(() => {
    // Ignores a slower, older response after the filters change.
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const params = {};
        if (filterType) params.goal_type = filterType;
        if (filterActive !== '') params.is_active = filterActive;
        const [goalsRes, statsRes] = await Promise.allSettled([
          goalsApi.list(params),
          goalsApi.statistics(),
        ]);
        if (cancelled) return;
        if (goalsRes.status === 'fulfilled') {
          const data = goalsRes.value.data;
          setGoals(Array.isArray(data) ? data : data?.results || []);
        }
        if (statsRes.status === 'fulfilled') {
          const map = {};
          for (const s of (statsRes.value.data.statistics || [])) {
            map[s.goal_id] = s;
          }
          setStatsMap(map);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [filterType, filterActive, reload]);

  const openCreate = () => {
    setEditItem(null);
    setForm(emptyForm());
    setFormError('');
    setFieldErrors({});
    setDialogOpen(true);
  };

  const openEdit = (item) => {
    setEditItem(item);
    setForm({
      name: item.name || '',
      goal_type: item.goal_type || 'weight',
      direction: item.direction || 'increase',
      target_value: item.target_value ?? '',
      start_value: item.start_value ?? '',
      start_date: item.start_date || localToday(),
      end_date: item.end_date || '',
    });
    setFormError('');
    setFieldErrors({});
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const formElement = e.currentTarget;
    setFormError('');
    const errors = validate(form);
    // Shown before focus moves, so screen readers read the error with the field.
    flushSync(() => setFieldErrors(errors));
    const [firstInvalid] = Object.keys(errors);
    if (firstInvalid) {
      formElement.elements[firstInvalid].focus();
      return;
    }

    const isDecrease = form.direction === 'decrease';
    const data = {
      name: form.name,
      goal_type: form.goal_type,
      direction: form.direction,
      target_value: Number(form.target_value),
      start_value: isDecrease ? Number(form.start_value) : null,
      start_date: form.start_date,
      end_date: form.end_date || undefined,
    };

    setSaving(true);
    try {
      if (editItem) {
        await goalsApi.update(editItem.id, data);
      } else {
        await goalsApi.create(data);
      }
      setDialogOpen(false);
      setReload((n) => n + 1);
      toast(editItem ? `Goal "${form.name.trim()}" updated.` : `Goal "${form.name.trim()}" created.`);
    } catch (err) {
      setFormError(apiErrorMessage(err, 'Save failed. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await goalsApi.delete(deleteTarget.id);
      setDeleteTarget(null);
      setReload((n) => n + 1);
      toast(`Goal "${deleteTarget.name}" deleted.`);
    } catch (err) {
      setDeleteTarget(null);
      toast(apiErrorMessage(err, 'Could not delete the goal. Please try again.'), 'danger');
    }
  };

  const setField = (name) => (e) => {
    setForm((p) => ({ ...p, [name]: e.target.value }));
    setFieldErrors((p) => ({ ...p, [name]: undefined }));
  };

  // A new goal suggests the usual direction for its type; an edited goal keeps its own.
  const setGoalType = (e) => {
    const goalType = e.target.value;
    setForm((p) => ({ ...p, goal_type: goalType, ...(editItem ? {} : { direction: suggestedDirection(goalType) }) }));
  };

  // Weight-loss goal with no start value yet: suggest the latest recorded weight.
  const needsStartWeight =
    dialogOpen && form.goal_type === 'weight' && form.direction === 'decrease' && form.start_value === '';
  useEffect(() => {
    if (!needsStartWeight) return undefined;
    let cancelled = false;
    fetchLatestWeight()
      .then((latest) => {
        if (cancelled || latest == null) return;
        setForm((p) => (p.start_value === '' ? { ...p, start_value: String(latest) } : p));
      })
      .catch(() => {}); // Only a suggestion: the user can type it.
    return () => { cancelled = true; };
  }, [needsStartWeight]);

  const unit = GOAL_TYPE_UNITS[form.goal_type];

  return (
    <div className="grid gap-7">
      <PageTitle
        title="Goals"
        description="Reach a target, get down to one, or stay under a daily limit."
        actions={<Button onClick={openCreate}>Add goal</Button>}
      />

      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <SegmentedControl label="Show" options={STATUS_OPTIONS} value={filterActive} onChange={setFilterActive} />
        <Select
          label="Goal type"
          options={TYPE_FILTER_OPTIONS}
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="w-full sm:w-52"
        />
      </div>

      {loading ? (
        <div className="grid place-items-center pt-10">
          <Spinner label="Loading goals" />
        </div>
      ) : goals.length === 0 ? (
        <div className="grid justify-items-center gap-4 py-12 text-center">
          <Text tone="muted">No goals found.</Text>
          <Button variant="ghost" onClick={openCreate}>Create your first goal</Button>
        </div>
      ) : (
        <div className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">
          {goals.map((g) => (
            <GoalCard key={g.id} goal={g} stat={statsMap[g.id]} onEdit={openEdit} onDelete={setDeleteTarget} />
          ))}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editItem ? 'Edit goal' : 'New goal'}
      >
        <form onSubmit={handleSave} noValidate className="grid gap-4">
          <TextField label="Goal name" name="name" error={fieldErrors.name} value={form.name} onChange={setField('name')} required maxLength={255} />
          <Select label="Goal type" options={TYPE_FORM_OPTIONS} value={form.goal_type} onChange={setGoalType} />
          <Select label="Direction" options={DIRECTION_OPTIONS} value={form.direction} onChange={setField('direction')} />
          <div className="grid items-start gap-4 sm:grid-cols-2">
            {form.direction === 'decrease' && (
              <TextField
                label={`Start value (${unit})`}
                name="start_value"
                error={fieldErrors.start_value}
                value={form.start_value}
                onChange={setField('start_value')}
                type="number"
                required
                min={0}
                step="any"
              />
            )}
            <TextField
              label={form.direction === 'limit' ? `Daily limit (${unit})` : `Target value (${unit})`}
              name="target_value"
              error={fieldErrors.target_value}
              value={form.target_value}
              onChange={setField('target_value')}
              type="number"
              required
              min={0}
              step="any"
              className={form.direction === 'decrease' ? undefined : 'sm:col-span-2'}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Start date" type="date" value={form.start_date} onChange={setField('start_date')} />
            <TextField label="End date (optional)" type="date" value={form.end_date} onChange={setField('end_date')} />
          </div>
          {formError && <Alert>{formError}</Alert>}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete goal"
        message={`Delete "${deleteTarget?.name}"? This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
