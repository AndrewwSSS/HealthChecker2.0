import { useId, useState } from 'react';
import { trainingsApi } from '../../api/trainings';
import { apiErrorMessage } from '../../utils/apiErrors';
import { TRAINING_ICONS } from '../../utils/typeIcons';
import { useToast } from '../../contexts/toast';
import { ActionMenu, Alert, Button, Chip, ChoiceList, Dialog, FileField, Text, TextField, Window } from '../../ui-kit';
import ExerciseSets from './ExerciseSets';
import { formatStart, trainingTypeName } from './trainingFormat';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';

function AddExerciseDialog({ exercises, onClose, onAdd }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const q = query.trim().toLowerCase();
  const shown = exercises.filter((e) => !q || e.name.toLowerCase().includes(q));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selected == null) { setError('Pick an exercise from the list.'); return; }
    setBusy(true);
    try {
      await onAdd(selected);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not add the exercise. Please try again.'));
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} title="Add exercise">
      <form onSubmit={handleSubmit} noValidate className="grid gap-4">
        <TextField label="Filter" type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoFocus maxLength={100} />
        <ChoiceList
          label="Exercises"
          options={shown.map((e) => ({
            value: e.id,
            label: e.name,
            description: [e.uses_weight && 'weight', e.uses_reps && 'reps', e.uses_duration && 'time'].filter(Boolean).join(', '),
          }))}
          value={selected}
          onChange={(id) => { setSelected(id); setError(''); }}
          empty={exercises.length === 0 ? 'No exercises yet. Add some on the Exercises page.' : 'No exercises match.'}
        />
        {error && <Alert>{error}</Alert>}
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="submit" size="sm" disabled={busy}>{busy ? 'Adding…' : 'Add exercise'}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function AddPhotoDialog({ onClose, onUpload }) {
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const choose = (e) => {
    const file = e.target.files[0] || null;
    setError('');
    if (file && file.size > MAX_PHOTO_BYTES) { setPhoto(null); setError('The photo must be 10 MB or smaller.'); return; }
    setPhoto(file);
  };

  const upload = async () => {
    setBusy(true);
    try {
      await onUpload(photo);
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not upload the photo. Please try again.'));
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Add training photo"
      actions={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={upload} disabled={!photo || busy}>{busy ? 'Uploading…' : 'Upload'}</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <FileField label="Choose photo" accept={PHOTO_TYPES} file={photo} onChange={choose} />
        {error && <Alert>{error}</Alert>}
      </div>
    </Dialog>
  );
}

/** One training: a summary, and its exercises and sets behind "Show exercises". */
export default function TrainingWindow({ training, exercises, onChanged, onEdit, onSaveTemplate, onDelete }) {
  const toast = useToast();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState(null); // 'exercise' | 'photo' | null

  const type = trainingTypeName(training.training_type);
  const items = training.training_exercises || [];
  const sets = items.flatMap((te) => te.approaches || []);
  const done = sets.filter((s) => s.is_complete).length;
  const photos = training.photos || [];
  const byId = new Map(exercises.map((e) => [e.id, e]));

  const summary = items.length === 0
    ? 'No exercises yet.'
    : `${items.length} ${items.length === 1 ? 'exercise' : 'exercises'}, ${done} / ${sets.length} sets done`;

  const run = async (action, successText, failText) => {
    try {
      await action();
      onChanged();
      if (successText) toast(successText);
    } catch (err) {
      toast(apiErrorMessage(err, failText), 'danger');
    }
  };

  return (
    <Window
      title={type}
      icon={TRAINING_ICONS[training.training_type]}
      description={formatStart(training.started_at)}
      action={training.duration_minutes ? <Chip tone="system">{training.duration_minutes} min</Chip> : null}
    >
      <Text tone="muted" size="sm">{summary}</Text>

      {photos.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label={`${type} photos`}>
          {photos.map((ph, i) => (
            <li key={ph.id} className="grid gap-1">
              <img src={ph.photo} alt={`${type} photo ${i + 1}`} loading="lazy" className="size-20 border border-system/16 object-cover" />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => run(() => trainingsApi.deletePhoto(training.id, ph.id), 'Photo removed.', 'Could not remove the photo.')}
                aria-label={`Remove ${type} photo ${i + 1}`}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex justify-between gap-2">
        {items.length === 0 ? (
          <Button size="sm" onClick={() => setDialog('exercise')}>Add exercise</Button>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={panelId}>
            {open ? 'Hide exercises' : 'Show exercises'}
          </Button>
        )}
        <ActionMenu
          label={`More actions for ${type}, ${formatStart(training.started_at)}`}
          items={[
            { label: 'Edit', onSelect: () => onEdit(training) },
            { label: 'Add photo', onSelect: () => setDialog('photo') },
            { label: 'Save as template', onSelect: () => onSaveTemplate(training) },
            { label: 'Delete training', tone: 'danger', onSelect: () => onDelete(training) },
          ]}
        />
      </div>

      {open && items.length > 0 && (
        <div id={panelId} className="mt-4 grid gap-3">
          {items.map((te) => (
            <ExerciseSets
              key={te.id}
              trainingId={training.id}
              item={te}
              exercise={byId.get(te.exercise)}
              onChanged={onChanged}
              onRemove={(item) => run(
                () => trainingsApi.deleteTrainingExercise(training.id, item.id),
                `${item.exercise_name_snapshot || 'Exercise'} removed.`,
                'Could not remove the exercise.',
              )}
            />
          ))}
          <div className="border-t border-system/16 pt-3">
            <Button size="sm" onClick={() => setDialog('exercise')}>Add exercise</Button>
          </div>
        </div>
      )}

      {dialog === 'exercise' && (
        <AddExerciseDialog
          exercises={exercises}
          onClose={() => setDialog(null)}
          onAdd={async (exerciseId) => {
            await trainingsApi.addExercise(training.id, { exercise_id: exerciseId });
            setDialog(null);
            setOpen(true);
            onChanged();
            toast(`${byId.get(exerciseId)?.name ?? 'Exercise'} added.`);
          }}
        />
      )}
      {dialog === 'photo' && (
        <AddPhotoDialog
          onClose={() => setDialog(null)}
          onUpload={async (photo) => {
            const fd = new FormData();
            fd.append('photo', photo);
            await trainingsApi.addPhoto(training.id, fd);
            setDialog(null);
            onChanged();
            toast('Photo added.');
          }}
        />
      )}
    </Window>
  );
}
