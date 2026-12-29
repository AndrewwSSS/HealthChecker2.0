import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { trainingsApi } from '../../api/trainings';
import { sanitizeFormData } from '../../utils/sanitize';
import { apiErrorMessage } from '../../utils/apiErrors';
import { useFabContext } from '../../contexts/fab';
import { useToast } from '../../contexts/toast';
import {
  Alert, Button, Checkbox, Chip, ConfirmDialog, Dialog, List, ListRow, PageTitle, Pagination, SegmentedControl, Select,
  Spinner, Tabs, Text, TextField, Window,
} from '../../ui-kit';
import TrainingWindow from './TrainingWindow';
import { TRAINING_TYPES, capitalize, formatStart, localTodayRange, setLabel, toLocalInput } from './trainingFormat';

const PAGE_SIZE = 10;
const TABS = [
  { value: 'sessions', label: 'Sessions' },
  { value: 'saved', label: 'Saved templates' },
];
const TYPE_OPTIONS = TRAINING_TYPES.map((t) => ({ value: t, label: capitalize(t) }));
const TYPE_FILTER_OPTIONS = [{ value: '', label: 'All types' }, ...TYPE_OPTIONS];
const WHEN_OPTIONS = [{ value: 'all', label: 'All' }, { value: 'today', label: 'Today' }];
const ORDER_OPTIONS = [{ value: 'newest', label: 'Newest' }, { value: 'oldest', label: 'Oldest' }];
const asList = (data) => (Array.isArray(data) ? data : data?.results || []);

export default function TrainingsPage() {
  const { registerFab } = useFabContext();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [tab, setTab] = useState('sessions');

  // Sessions: server-side filters and pages. "reload" refreshes without a spinner.
  const [type, setType] = useState('');
  const [when, setWhen] = useState('all');
  const [order, setOrder] = useState('newest');
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState({ view: null, items: [], count: 0, failed: false });
  const [exercises, setExercises] = useState([]);
  const view = [page, type, when, order].join('|');

  // Saved templates
  const [savedReload, setSavedReload] = useState(0);
  const [saved, setSaved] = useState({ loaded: false, items: [], failed: false });

  // Dialogs
  const [trainingDialog, setTrainingDialog] = useState(location.state?.create ? { item: null } : null); // { item } (item null = new)
  const [trainingForm, setTrainingForm] = useState(() => ({ training_type: 'power', started_at: toLocalInput(), duration_minutes: '' }));
  const [templateFor, setTemplateFor] = useState(null);
  const [templateName, setTemplateName] = useState('');
  const [loadFor, setLoadFor] = useState(null);
  const [loadForm, setLoadForm] = useState({ training_type: 'power', started_at: '' });
  const [editTemplate, setEditTemplate] = useState(null);
  const [editTemplateForm, setEditTemplateForm] = useState({ name: '', is_public: false });
  const [dialogError, setDialogError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteTraining, setDeleteTraining] = useState(null);
  const [deleteTemplate, setDeleteTemplate] = useState(null);

  // Opened from the Dashboard's quick action. Cleared, so a reload doesn't open the dialog again.
  useEffect(() => {
    if (location.state?.create) navigate('.', { replace: true, state: null });
  }, [location.state, navigate]);

  useEffect(() => {
    let cancelled = false;
    const params = { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, ordering: order };
    if (type) params.training_type = type;
    if (when === 'today') Object.assign(params, localTodayRange());
    trainingsApi.list(params)
      .then((res) => ({ items: asList(res.data), count: res.data?.count ?? asList(res.data).length, failed: false }))
      .catch(() => ({ items: [], count: 0, failed: true }))
      .then((r) => { if (!cancelled) setResult({ view: [page, type, when, order].join('|'), ...r }); });
    return () => { cancelled = true; };
  }, [page, type, when, order, reload]);

  // Exercise definitions (which fields a set uses). Loaded once; failure only hides those details.
  useEffect(() => {
    trainingsApi.listExercises({ limit: 500 })
      .then((res) => setExercises(asList(res.data)))
      .catch(() => setExercises([]));
  }, []);

  useEffect(() => {
    if (tab !== 'saved') return undefined;
    let cancelled = false;
    trainingsApi.listSaved()
      .then((res) => ({ items: asList(res.data), failed: false }))
      .catch(() => ({ items: [], failed: true }))
      .then((r) => { if (!cancelled) setSaved({ loaded: true, ...r }); });
    return () => { cancelled = true; };
  }, [tab, savedReload]);

  const refresh = () => setReload((n) => n + 1);
  const filterChange = (setter) => (value) => { setter(value); setPage(1); };

  const openTraining = (item) => {
    setTrainingForm(item
      ? { training_type: item.training_type, started_at: toLocalInput(item.started_at), duration_minutes: item.duration_minutes ?? '' }
      : { training_type: 'power', started_at: toLocalInput(), duration_minutes: '' });
    setDialogError('');
    setTrainingDialog({ item });
  };

  useEffect(() => {
    registerFab(tab === 'sessions' ? () => openTraining(null) : null);
    return () => registerFab(null);
  }, [tab, registerFab]);

  const handleSaveTraining = async (e) => {
    e.preventDefault();
    const { item } = trainingDialog;
    if (!trainingForm.started_at) { setDialogError('Pick when the training started.'); return; }
    const minutes = String(trainingForm.duration_minutes).trim();
    if (minutes !== '' && !(/^\d+$/.test(minutes) && Number(minutes) >= 1 && Number(minutes) <= 1440)) {
      setDialogError('Duration must be a whole number of minutes, from 1 to 1440.');
      return;
    }
    // The field holds local time; the API stores UTC.
    const data = sanitizeFormData({
      training_type: trainingForm.training_type,
      started_at: new Date(trainingForm.started_at).toISOString(),
      duration_minutes: minutes === '' ? null : Number(minutes),
    });
    setBusy(true);
    setDialogError('');
    try {
      if (item) await trainingsApi.update(item.id, data);
      else await trainingsApi.create(data);
      setTrainingDialog(null);
      refresh();
      toast(`${capitalize(data.training_type)} training ${item ? 'updated' : 'logged'}.`);
    } catch (err) {
      setDialogError(apiErrorMessage(err, 'Could not save the training. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTraining = async () => {
    const target = deleteTraining;
    setDeleteTraining(null);
    try {
      await trainingsApi.delete(target.id);
      if (result.items.length === 1 && page > 1) setPage(page - 1);
      else refresh();
      toast(`${capitalize(target.training_type)} training deleted.`);
    } catch (err) {
      toast(apiErrorMessage(err, 'Could not delete the training.'), 'danger');
    }
  };

  const openSaveTemplate = (training) => {
    setTemplateFor(training);
    setTemplateName('');
    setDialogError('');
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    const name = templateName.trim();
    if (!name) { setDialogError('Enter a name for the template.'); return; }
    setBusy(true);
    try {
      await trainingsApi.saveTraining(sanitizeFormData({ training_id: templateFor.id, name }));
      setTemplateFor(null);
      setSavedReload((n) => n + 1);
      toast(`Template "${name}" saved.`);
    } catch (err) {
      setDialogError(apiErrorMessage(err, 'Could not save the template.'));
    } finally {
      setBusy(false);
    }
  };

  const openLoad = (template) => {
    setLoadFor(template);
    setLoadForm({ training_type: 'power', started_at: toLocalInput() });
    setDialogError('');
  };

  const handleLoad = async (e) => {
    e.preventDefault();
    if (!loadForm.started_at) { setDialogError('Pick when the training started.'); return; }
    setBusy(true);
    try {
      await trainingsApi.loadSaved(loadFor.id, sanitizeFormData({
        training_type: loadForm.training_type,
        started_at: new Date(loadForm.started_at).toISOString(),
      }));
      setLoadFor(null);
      setTab('sessions');
      setType('');
      setWhen('all');
      setOrder('newest');
      setPage(1);
      refresh();
      toast(`"${loadFor.name}" added as a ${loadForm.training_type} training.`);
    } catch (err) {
      setDialogError(apiErrorMessage(err, 'Could not add the training.'));
    } finally {
      setBusy(false);
    }
  };

  const openEditTemplate = (template) => {
    setEditTemplate(template);
    setEditTemplateForm({ name: template.name, is_public: Boolean(template.is_public) });
    setDialogError('');
  };

  const handleEditTemplate = async (e) => {
    e.preventDefault();
    const name = editTemplateForm.name.trim();
    if (!name) { setDialogError('Enter a name for the template.'); return; }
    setBusy(true);
    try {
      // Only send a changed name: the server refuses a name that is already taken, even your own.
      const data = { is_public: editTemplateForm.is_public };
      if (name !== editTemplate.name) data.name = name;
      await trainingsApi.updateSaved(editTemplate.id, sanitizeFormData(data));
      setEditTemplate(null);
      setSavedReload((n) => n + 1);
      toast(`Template "${name}" saved.`);
    } catch (err) {
      setDialogError(apiErrorMessage(err, 'Could not save the template.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTemplate = async () => {
    const target = deleteTemplate;
    setDeleteTemplate(null);
    try {
      await trainingsApi.deleteSaved(target.id);
      setSavedReload((n) => n + 1);
      toast(`Template "${target.name}" deleted.`);
    } catch (err) {
      toast(apiErrorMessage(err, 'Could not delete the template.'), 'danger');
    }
  };

  const pageCount = Math.max(1, Math.ceil(result.count / PAGE_SIZE));
  const filtered = Boolean(type) || when === 'today';
  const errorAlert = dialogError && <Alert>{dialogError}</Alert>;
  const dialogButtons = (onCancel, label, busyLabel) => (
    <div className="mt-2 flex flex-wrap justify-end gap-2">
      <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
      <Button type="submit" size="sm" disabled={busy}>{busy ? busyLabel : label}</Button>
    </div>
  );

  return (
    <div className="grid gap-7">
      <PageTitle title="Trainings" description="Log trainings, their exercises and sets. Tick a set when it's done." />

      <Tabs label="Trainings view" tabs={TABS} value={tab} onChange={setTab}>
        {tab === 'sessions' ? (
          <div className="grid gap-7">
            <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
              <Select
                label="Type"
                options={TYPE_FILTER_OPTIONS}
                value={type}
                onChange={(e) => filterChange(setType)(e.target.value)}
                className="w-full sm:w-44"
              />
              <SegmentedControl label="When" options={WHEN_OPTIONS} value={when} onChange={filterChange(setWhen)} className="pb-1" />
              <SegmentedControl label="Order" options={ORDER_OPTIONS} value={order} onChange={filterChange(setOrder)} className="pb-1" />
            </div>

            {result.view !== view ? (
              <div className="grid place-items-center pt-10"><Spinner label="Loading trainings" /></div>
            ) : result.failed ? (
              <Alert>Could not load the trainings. Please reload the page.</Alert>
            ) : result.items.length === 0 ? (
              <div className="grid justify-items-center gap-4 py-12 text-center">
                <Text tone="muted">{filtered ? 'No trainings match these filters.' : 'No trainings logged yet.'}</Text>
                {!filtered && <Button variant="ghost" onClick={() => openTraining(null)}>Log your first training</Button>}
              </div>
            ) : (
              <>
                <div className="grid items-start gap-7 lg:grid-cols-2">
                  {result.items.map((t) => (
                    <TrainingWindow
                      key={t.id}
                      training={t}
                      exercises={exercises}
                      onChanged={refresh}
                      onEdit={openTraining}
                      onSaveTemplate={openSaveTemplate}
                      onDelete={setDeleteTraining}
                    />
                  ))}
                </div>
                <Pagination page={page} pageCount={pageCount} onChange={setPage} label="Training pages" />
              </>
            )}
          </div>
        ) : !saved.loaded ? (
          <div className="grid place-items-center pt-10"><Spinner label="Loading templates" /></div>
        ) : saved.failed ? (
          <Alert>Could not load the templates. Please reload the page.</Alert>
        ) : saved.items.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-12 text-center">
            <Text tone="muted">No saved templates yet.</Text>
            <Text tone="muted" size="sm">Use "Save as template" on a training to reuse it later.</Text>
          </div>
        ) : (
          <div className="grid items-start gap-7 md:grid-cols-2 lg:grid-cols-3">
            {saved.items.map((t) => (
              <Window
                key={t.id}
                title={t.name}
                action={!t.is_own ? <Chip>Shared</Chip> : t.is_public ? <Chip tone="system">Public</Chip> : null}
              >
                {(t.saved_exercises || []).length === 0 ? (
                  <Text tone="muted" size="sm">No exercises.</Text>
                ) : (
                  <List label={`${t.name} exercises`}>
                    {t.saved_exercises.map((ex) => (
                      <ListRow
                        key={ex.id}
                        title={ex.exercise_name_snapshot}
                        subtitle={(ex.saved_approaches || []).map(setLabel).join(', ') || 'No sets'}
                      />
                    ))}
                  </List>
                )}
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => openLoad(t)} aria-label={`Add as training: ${t.name}`}>Add as training</Button>
                  {t.is_own && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => openEditTemplate(t)} aria-label={`Edit ${t.name}`}>Edit</Button>
                      <Button size="sm" variant="danger" onClick={() => setDeleteTemplate(t)} aria-label={`Delete ${t.name}`}>Delete</Button>
                    </>
                  )}
                </div>
              </Window>
            ))}
          </div>
        )}
      </Tabs>

      <Dialog
        open={Boolean(trainingDialog)}
        onClose={() => setTrainingDialog(null)}
        title={trainingDialog?.item ? 'Edit training' : 'Log training'}
      >
        <form onSubmit={handleSaveTraining} noValidate className="grid gap-4">
          <Select
            label="Type"
            options={TYPE_OPTIONS}
            value={trainingForm.training_type}
            onChange={(e) => setTrainingForm((p) => ({ ...p, training_type: e.target.value }))}
          />
          <TextField
            label="Started at"
            type="datetime-local"
            value={trainingForm.started_at}
            onChange={(e) => { setTrainingForm((p) => ({ ...p, started_at: e.target.value })); setDialogError(''); }}
            required
          />
          <TextField
            label="Duration (minutes, optional)"
            type="number"
            min={1}
            max={1440}
            step={1}
            value={trainingForm.duration_minutes}
            onChange={(e) => { setTrainingForm((p) => ({ ...p, duration_minutes: e.target.value })); setDialogError(''); }}
          />
          {errorAlert}
          {dialogButtons(() => setTrainingDialog(null), 'Save', 'Saving…')}
        </form>
      </Dialog>

      <Dialog open={Boolean(templateFor)} onClose={() => setTemplateFor(null)} title="Save as template">
        <form onSubmit={handleSaveTemplate} noValidate className="grid gap-4">
          {templateFor && <Text tone="muted" size="sm">{capitalize(templateFor.training_type)}, {formatStart(templateFor.started_at)}</Text>}
          <TextField
            label="Template name"
            value={templateName}
            onChange={(e) => { setTemplateName(e.target.value); setDialogError(''); }}
            required
            autoFocus
            maxLength={100}
          />
          {errorAlert}
          {dialogButtons(() => setTemplateFor(null), 'Save template', 'Saving…')}
        </form>
      </Dialog>

      <Dialog open={Boolean(loadFor)} onClose={() => setLoadFor(null)} title={`Add "${loadFor?.name ?? ''}" as a training`}>
        <form onSubmit={handleLoad} noValidate className="grid gap-4">
          <Select
            label="Type"
            options={TYPE_OPTIONS}
            value={loadForm.training_type}
            onChange={(e) => setLoadForm((p) => ({ ...p, training_type: e.target.value }))}
          />
          <TextField
            label="Started at"
            type="datetime-local"
            value={loadForm.started_at}
            onChange={(e) => { setLoadForm((p) => ({ ...p, started_at: e.target.value })); setDialogError(''); }}
            required
          />
          {errorAlert}
          {dialogButtons(() => setLoadFor(null), 'Add training', 'Adding…')}
        </form>
      </Dialog>

      <Dialog open={Boolean(editTemplate)} onClose={() => setEditTemplate(null)} title="Edit template">
        <form onSubmit={handleEditTemplate} noValidate className="grid gap-4">
          <TextField
            label="Name"
            value={editTemplateForm.name}
            onChange={(e) => { setEditTemplateForm((p) => ({ ...p, name: e.target.value })); setDialogError(''); }}
            required
            maxLength={100}
          />
          <Checkbox
            label="Public"
            description="Other users can see this template and add it as a training."
            checked={editTemplateForm.is_public}
            onChange={(e) => setEditTemplateForm((p) => ({ ...p, is_public: e.target.checked }))}
          />
          {errorAlert}
          {dialogButtons(() => setEditTemplate(null), 'Save', 'Saving…')}
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTraining)}
        title="Delete training"
        message={deleteTraining
          ? `Delete the ${deleteTraining.training_type} training of ${formatStart(deleteTraining.started_at)}, with its sets and photos? This cannot be undone.`
          : ''}
        onConfirm={handleDeleteTraining}
        onCancel={() => setDeleteTraining(null)}
      />
      <ConfirmDialog
        open={Boolean(deleteTemplate)}
        title="Delete template"
        message={`Delete the template "${deleteTemplate?.name ?? ''}"? Trainings made from it stay.`}
        onConfirm={handleDeleteTemplate}
        onCancel={() => setDeleteTemplate(null)}
      />
    </div>
  );
}
