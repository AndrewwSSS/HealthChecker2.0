import { useEffect, useState } from 'react';
import { goalsApi } from '../../api/goals';
import { sanitizeFormData } from '../../utils/sanitize';
import { localToday } from '../../utils/dates';
import { apiErrorMessage } from '../../utils/apiErrors';
import { useFab } from '../../contexts/fab';
import { useToast } from '../../contexts/toast';
import {
  Alert, Button, Chip, ConfirmDialog, Dialog, PageTitle, ProgressBar, SegmentedControl, Select, Spinner,
  StatTile, StatusRibbon, Text, TextField, Window,
} from '../../ui-kit';

const GOAL_TYPES = ['weight', 'steps', 'water', 'carbohydrates', 'protein', 'fats', 'calories'];

const GOAL_TYPE_UNITS = {
  weight: 'kg', steps: 'steps', water: 'ml',
  carbohydrates: 'g', protein: 'g', fats: 'g', calories: 'kcal',
};

const emptyForm = () => ({
  name: '', goal_type: 'weight', target_value: '',
  start_date: localToday(),
  end_date: '',
});

const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const formatNumber = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });

// "2026-12-31" → "Dec 31, 2026" (read as a calendar date, so no time-zone shift).
const formatDate = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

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

function GoalCard({ goal, currentValue, onEdit, onDelete }) {
  const current = currentValue ?? 0;
  const target = goal.target_value || 1;
  const progress = current / target;
  const unit = GOAL_TYPE_UNITS[goal.goal_type] || '';
  const isComplete = progress >= 1;

  return (
    <Window title={goal.name}>
      {isComplete && <StatusRibbon>Achieved</StatusRibbon>}

      <div className="flex flex-wrap gap-2">
        <Chip tone={isComplete ? 'gold' : 'system'}>{capitalize(goal.goal_type)}</Chip>
        {goal.end_date && <Chip>Until {formatDate(goal.end_date)}</Chip>}
      </div>

      <StatTile plain value={formatNumber(current)} unit={`/ ${formatNumber(goal.target_value)} ${unit}`} className="mt-3" />
      <ProgressBar label="Progress" value={progress} tone={isComplete ? 'gold' : 'system'} className="mt-2" />

      <Text tone="muted" size="sm" className="mt-3">Started {formatDate(goal.start_date)}</Text>

      <div className="mt-4 flex gap-2">
        <Button size="sm" variant="ghost" onClick={() => onEdit(goal)} aria-label={`Edit ${goal.name}`}>
          Edit
        </Button>
        <Button size="sm" variant="danger" onClick={() => onDelete(goal)} aria-label={`Delete ${goal.name}`}>
          Delete
        </Button>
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
            map[s.goal_id] = s.actual_value;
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
    setDialogOpen(true);
  };

  useFab(openCreate);

  const openEdit = (item) => {
    setEditItem(item);
    setForm({
      name: item.name || '',
      goal_type: item.goal_type || 'weight',
      target_value: item.target_value ?? '',
      start_date: item.start_date || localToday(),
      end_date: item.end_date || '',
    });
    setFormError('');
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) { setFormError('Name is required.'); return; }
    if (form.target_value === '' || isNaN(Number(form.target_value))) {
      setFormError('Target value must be a number.');
      return;
    }

    const safe = sanitizeFormData({
      name: form.name,
      goal_type: form.goal_type,
      target_value: Number(form.target_value),
      start_date: form.start_date,
      end_date: form.end_date || undefined,
    });

    setSaving(true);
    try {
      if (editItem) {
        await goalsApi.update(editItem.id, safe);
      } else {
        await goalsApi.create(safe);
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

  const setField = (name) => (e) => setForm((p) => ({ ...p, [name]: e.target.value }));

  return (
    <div className="grid gap-7">
      <PageTitle title="Goals" description="Reach a target value, optionally before an end date." />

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
            <GoalCard key={g.id} goal={g} currentValue={statsMap[g.id]} onEdit={openEdit} onDelete={setDeleteTarget} />
          ))}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editItem ? 'Edit goal' : 'New goal'}
      >
        <form onSubmit={handleSave} noValidate className="grid gap-4">
          {formError && <Alert>{formError}</Alert>}
          <TextField label="Goal name" value={form.name} onChange={setField('name')} required maxLength={255} />
          <Select label="Goal type" options={TYPE_FORM_OPTIONS} value={form.goal_type} onChange={setField('goal_type')} />
          <TextField
            label={`Target value (${GOAL_TYPE_UNITS[form.goal_type]})`}
            value={form.target_value}
            onChange={setField('target_value')}
            type="number"
            required
            min={0}
            step="any"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Start date" type="date" value={form.start_date} onChange={setField('start_date')} />
            <TextField label="End date (optional)" type="date" value={form.end_date} onChange={setField('end_date')} />
          </div>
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
