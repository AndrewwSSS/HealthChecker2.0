import { useState } from 'react';
import { trainingsApi } from '../../api/trainings';
import { apiErrorMessage } from '../../utils/apiErrors';
import { useToast } from '../../contexts/toast';
import { Button, Checkbox, Text, TextField } from '../../ui-kit';
import { setLabel } from './trainingFormat';

// Which fields an exercise uses. Without its definition (deleted exercise), only reps.
const fieldsFor = (def) => (def
  ? { weight: def.uses_weight, reps: def.uses_reps, duration_seconds: def.uses_duration }
  : { weight: false, reps: true, duration_seconds: false });

const FIELD_INPUTS = [
  ['weight', 'Weight (kg)', 'any'],
  ['reps', 'Reps', 1],
  ['duration_seconds', 'Seconds', 1],
];

/** Kg / reps / seconds fields for one set. onSubmit(values) gets numbers or null. */
function SetForm({ fields, initial, submitLabel, onSubmit, onCancel, exerciseName }) {
  const [vals, setVals] = useState({
    weight: initial?.weight ?? '', reps: initial?.reps ?? '', duration_seconds: initial?.duration_seconds ?? '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {};
    for (const [key, label, step] of FIELD_INPUTS) {
      if (!fields[key]) continue;
      const raw = String(vals[key]).trim();
      if (raw === '') { payload[key] = null; continue; }
      const n = Number(raw);
      if (!(n >= 0) || (step === 1 && !Number.isInteger(n))) {
        setError(`${label} must be ${step === 1 ? 'a whole number' : 'a number'}, 0 or more.`);
        return;
      }
      payload[key] = n;
    }
    setBusy(true);
    const ok = await onSubmit(payload);
    if (!ok) setBusy(false);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-2 py-2">
      <div className="flex flex-wrap items-end gap-2">
        {FIELD_INPUTS.filter(([key]) => fields[key]).map(([key, label, step]) => (
          <TextField
            key={key}
            label={label}
            aria-label={`${label}, ${exerciseName}`}
            type="number"
            min={0}
            step={step}
            value={vals[key]}
            onChange={(e) => { setVals((p) => ({ ...p, [key]: e.target.value })); setError(''); }}
            className="w-28"
          />
        ))}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>{submitLabel}</Button>
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        </div>
      </div>
      {error && <Text tone="danger" size="sm" role="alert">{error}</Text>}
    </form>
  );
}

/** One exercise of a training: its sets (tick when done), edit, add, remove. */
export default function ExerciseSets({ trainingId, item, exercise, onChanged, onRemove }) {
  const toast = useToast();
  const [editingId, setEditingId] = useState(null);
  const [adding, setAdding] = useState(false);
  const name = item.exercise_name_snapshot || exercise?.name || 'Exercise';
  const fields = fieldsFor(exercise);
  const sets = item.approaches || [];
  const done = sets.filter((s) => s.is_complete).length;

  // Runs a change, refreshes the training list, reports failures. Returns true when it worked.
  const change = async (action, failText) => {
    try {
      await action();
      onChanged();
      return true;
    } catch (err) {
      toast(apiErrorMessage(err, failText), 'danger');
      return false;
    }
  };

  return (
    <section aria-label={name} className="border-t border-system/16 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-display font-semibold text-frost">
          {name} <span className="font-body text-sm font-normal text-mist">{done} / {sets.length} sets</span>
        </h4>
        <Button size="sm" variant="danger" onClick={() => onRemove(item)} aria-label={`Remove ${name}`}>Remove</Button>
      </div>

      <ul className="mt-1">
        {sets.map((set, i) => (
          <li key={set.id}>
            {editingId === set.id ? (
              <SetForm
                fields={fields}
                initial={set}
                exerciseName={`set ${i + 1} of ${name}`}
                submitLabel="Save"
                onCancel={() => setEditingId(null)}
                onSubmit={async (data) => {
                  const ok = await change(() => trainingsApi.updateApproach(set.id, data), 'Could not save the set.');
                  if (ok) setEditingId(null);
                  return ok;
                }}
              />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                <Checkbox
                  label={`Set ${i + 1}: ${setLabel(set)}`}
                  checked={set.is_complete}
                  onChange={(e) => change(
                    () => trainingsApi.updateApproach(set.id, { is_complete: e.target.checked }),
                    'Could not update the set.',
                  )}
                />
                <span className="flex gap-1.5">
                  <Button size="sm" variant="ghost" onClick={() => setEditingId(set.id)} aria-label={`Edit set ${i + 1} of ${name}`}>Edit</Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => change(() => trainingsApi.deleteApproach(set.id), 'Could not remove the set.')}
                    aria-label={`Remove set ${i + 1} of ${name}`}
                  >
                    Remove
                  </Button>
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>

      {adding ? (
        <SetForm
          fields={fields}
          initial={sets.at(-1)}
          exerciseName={`new set of ${name}`}
          submitLabel="Add set"
          onCancel={() => setAdding(false)}
          onSubmit={async (data) => {
            const ok = await change(() => trainingsApi.addApproach(trainingId, item.id, data), 'Could not add the set.');
            if (ok) setAdding(false);
            return ok;
          }}
        />
      ) : (
        <Button size="sm" variant="ghost" onClick={() => setAdding(true)} className="mt-1" aria-label={`Add set to ${name}`}>
          Add set
        </Button>
      )}
    </section>
  );
}
