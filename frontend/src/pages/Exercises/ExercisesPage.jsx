import { useEffect, useState } from 'react';
import { trainingsApi } from '../../api/trainings';
import { sanitizeFormData } from '../../utils/sanitize';
import { apiErrorMessage } from '../../utils/apiErrors';
import { useFab } from '../../contexts/fab';
import { useToast } from '../../contexts/toast';
import {
  Alert, Button, Checkbox, Chip, ConfirmDialog, Dialog, PageTitle, SegmentedControl, Spinner, Text, TextArea, TextField,
  Window,
} from '../../ui-kit';

const EMPTY = { name: '', description: '', uses_weight: true, uses_reps: true, uses_duration: false };

const TRACKS = [
  ['uses_weight', 'Weight', 'Kilograms per set'],
  ['uses_reps', 'Reps', 'Repetitions per set'],
  ['uses_duration', 'Time', 'Seconds per set, e.g. a plank'],
];

const SHOW_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'mine', label: 'Mine' },
  { value: 'system', label: 'System' },
];

const asList = (data) => (Array.isArray(data) ? data : data?.results || []);

function ExerciseWindow({ exercise, onEdit, onDelete }) {
  const tracks = TRACKS.filter(([key]) => exercise[key]);
  return (
    <Window title={exercise.name} action={exercise.is_system ? <Chip>System</Chip> : null}>
      {exercise.description && <Text tone="muted" size="sm" className="mb-3 line-clamp-3">{exercise.description}</Text>}
      <div className="flex flex-wrap gap-1.5">
        {tracks.length === 0
          ? <Text tone="muted" size="sm">Tracks nothing yet.</Text>
          : tracks.map(([key, label]) => <Chip key={key} tone="system">{label}</Chip>)}
      </div>
      {!exercise.is_system && (
        <div className="mt-4 flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => onEdit(exercise)} aria-label={`Edit ${exercise.name}`}>Edit</Button>
          <Button size="sm" variant="danger" onClick={() => onDelete(exercise)} aria-label={`Delete ${exercise.name}`}>Delete</Button>
        </div>
      )}
    </Window>
  );
}

export default function ExercisesPage() {
  const toast = useToast();
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState({ loaded: false, items: [], failed: false });
  const [query, setQuery] = useState('');
  const [show, setShow] = useState('all');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // A personal list is small, so all of it is loaded and searched in the browser.
  useEffect(() => {
    let cancelled = false;
    trainingsApi.listExercises({ limit: 500 })
      .then((res) => ({ items: asList(res.data), failed: false }))
      .catch(() => ({ items: [], failed: true }))
      .then((r) => { if (!cancelled) setResult({ loaded: true, ...r }); });
    return () => { cancelled = true; };
  }, [reload]);

  const refresh = () => setReload((n) => n + 1);

  const openCreate = () => {
    setEditItem(null);
    setForm(EMPTY);
    setFormError('');
    setDialogOpen(true);
  };

  useFab(openCreate);

  const openEdit = (item) => {
    setEditItem(item);
    setForm({
      name: item.name || '',
      description: item.description || '',
      uses_weight: Boolean(item.uses_weight),
      uses_reps: Boolean(item.uses_reps),
      uses_duration: Boolean(item.uses_duration),
    });
    setFormError('');
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) { setFormError('Name is required.'); return; }
    if (!TRACKS.some(([key]) => form[key])) { setFormError('Pick at least one thing to track.'); return; }

    const data = sanitizeFormData({ ...form, name });
    setSaving(true);
    setFormError('');
    try {
      if (editItem) await trainingsApi.updateExercise(editItem.id, data);
      else await trainingsApi.createExercise(data);
      setDialogOpen(false);
      refresh();
      toast(`Exercise "${name}" ${editItem ? 'updated' : 'created'}.`);
    } catch (err) {
      setFormError(apiErrorMessage(err, 'Could not save the exercise. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await trainingsApi.deleteExercise(target.id);
      refresh();
      toast(`Exercise "${target.name}" deleted.`);
    } catch (err) {
      toast(apiErrorMessage(err, 'Could not delete the exercise. Please try again.'), 'danger');
    }
  };

  const q = query.trim().toLowerCase();
  const shown = result.items.filter((ex) => (
    (!q || ex.name.toLowerCase().includes(q))
    && (show === 'all' || (show === 'system') === Boolean(ex.is_system))
  ));
  const filtered = Boolean(q) || show !== 'all';

  return (
    <div className="grid gap-7">
      <PageTitle title="Exercises" description="What you can add to a training, and what each set records." />

      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <TextField
          label="Search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={100}
          className="w-full sm:w-72"
        />
        <SegmentedControl label="Show" options={SHOW_OPTIONS} value={show} onChange={setShow} className="pb-1" />
      </div>

      {!result.loaded ? (
        <div className="grid place-items-center pt-10"><Spinner label="Loading exercises" /></div>
      ) : result.failed ? (
        <Alert>Could not load the exercises. Please reload the page.</Alert>
      ) : shown.length === 0 ? (
        <div className="grid justify-items-center gap-4 py-12 text-center">
          <Text tone="muted">{filtered ? 'No exercises match.' : 'No exercises yet.'}</Text>
          {!filtered && <Button variant="ghost" onClick={openCreate}>Add your first exercise</Button>}
        </div>
      ) : (
        <div className="grid items-start gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((ex) => (
            <ExerciseWindow key={ex.id} exercise={ex} onEdit={openEdit} onDelete={setDeleteTarget} />
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} title={editItem ? 'Edit exercise' : 'New exercise'}>
        <form onSubmit={handleSave} noValidate className="grid gap-4">
          <TextField
            label="Name"
            value={form.name}
            onChange={(e) => { setForm((p) => ({ ...p, name: e.target.value })); setFormError(''); }}
            required
            maxLength={100}
            autoFocus
          />
          <TextArea
            label="Description"
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            rows={2}
            maxLength={1000}
          />
          <fieldset className="m-0 grid min-w-0 gap-3 border-0 p-0">
            <legend className="mb-2 p-0 font-display text-sm text-mist">Each set records</legend>
            {TRACKS.map(([key, label, description]) => (
              <Checkbox
                key={key}
                label={label}
                description={description}
                checked={form[key]}
                onChange={(e) => { setForm((p) => ({ ...p, [key]: e.target.checked })); setFormError(''); }}
              />
            ))}
          </fieldset>
          {formError && <Alert>{formError}</Alert>}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete exercise"
        message={`Delete "${deleteTarget?.name ?? ''}"? Trainings that use it keep the exercise name and sets.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
