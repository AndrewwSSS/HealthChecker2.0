import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { mealsApi } from '../../api/meals';
import { sanitizeFormData } from '../../utils/sanitize';
import { localToday } from '../../utils/dates';
import { apiErrorMessage } from '../../utils/apiErrors';
import { useFabContext } from '../../contexts/fab';
import { useToast } from '../../contexts/toast';
import NutritionChips from '../../components/common/NutritionChips';
import {
  Alert, Button, ConfirmDialog, Dialog, List, ListRow, PageTitle, Select, Spinner, StatTile, Tabs, Text, TextField, Window,
} from '../../ui-kit';
import MealWindow from './MealWindow';
import AddItemDialog from './AddItemDialog';
import PhotoAnalyzeDialog from './PhotoAnalyzeDialog';

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];
const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
// Today in the user's time zone, as YYYY-MM-DD.
const asList = (data) => (Array.isArray(data) ? data : data?.results || []);
const sum = (meals, field) => meals.reduce((s, m) => s + (m[field] || 0), 0);

const TABS = [
  { value: 'daily', label: 'Daily meals' },
  { value: 'saved', label: 'Saved templates' },
];
const TYPE_OPTIONS = MEAL_TYPES.map((t) => ({ value: t, label: capitalize(t) }));
const TYPE_FILTER_OPTIONS = [{ value: '', label: 'All meals' }, ...TYPE_OPTIONS];
const DATE_LIMITS = { min: '2000-01-01', max: '2099-12-31' };

// "2026-11-10" → "Tuesday, November 10" (read as a calendar date, so no time-zone shift).
const formatDay = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

export default function MealsPage() {
  const { registerFab } = useFabContext();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [tab, setTab] = useState('daily');

  // Daily meals. "view" = what is shown; "reload" refreshes it after a change without a spinner.
  const [date, setDate] = useState(localToday);
  const [filterType, setFilterType] = useState('');
  const [reload, setReload] = useState(0);
  const [daily, setDaily] = useState({ view: null, meals: [], failed: false });
  const view = `${date}|${filterType}`;

  // Saved templates
  const [savedReload, setSavedReload] = useState(0);
  const [saved, setSaved] = useState({ loaded: false, items: [], failed: false });

  // Dialogs
  const [createOpen, setCreateOpen] = useState(Boolean(location.state?.create));
  const [newType, setNewType] = useState('breakfast');
  const [createError, setCreateError] = useState('');
  const [addFor, setAddFor] = useState(null); // { meal, type }
  const [photoMeal, setPhotoMeal] = useState(null);
  const [saveFor, setSaveFor] = useState(null);
  const [templateName, setTemplateName] = useState('');
  const [templateError, setTemplateError] = useState('');
  const [loadFor, setLoadFor] = useState(null);
  const [loadDate, setLoadDate] = useState(localToday);
  const [loadType, setLoadType] = useState('breakfast');
  const [loadError, setLoadError] = useState('');
  const [deleteMeal, setDeleteMeal] = useState(null);
  const [deleteTemplate, setDeleteTemplate] = useState(null);
  const [busy, setBusy] = useState(false);

  // Opened from the Dashboard's quick action. Cleared, so a reload doesn't open the dialog again.
  useEffect(() => {
    if (location.state?.create) navigate('.', { replace: true, state: null });
  }, [location.state, navigate]);

  useEffect(() => {
    let cancelled = false;
    const params = { date_from: date, date_to: date };
    if (filterType) params.meal_type = filterType;
    mealsApi.list(params)
      .then((res) => ({ meals: asList(res.data), failed: false }))
      .catch(() => ({ meals: [], failed: true }))
      .then((result) => { if (!cancelled) setDaily({ view: `${date}|${filterType}`, ...result }); });
    return () => { cancelled = true; };
  }, [date, filterType, reload]);

  useEffect(() => {
    if (tab !== 'saved') return undefined;
    let cancelled = false;
    mealsApi.listSaved()
      .then((res) => ({ items: asList(res.data), failed: false }))
      .catch(() => ({ items: [], failed: true }))
      .then((result) => { if (!cancelled) setSaved({ loaded: true, ...result }); });
    return () => { cancelled = true; };
  }, [tab, savedReload]);

  // The + button adds a meal, only on the daily tab.
  useEffect(() => {
    registerFab(tab === 'daily' ? () => { setCreateError(''); setCreateOpen(true); } : null);
    return () => registerFab(null);
  }, [tab, registerFab]);

  const refresh = () => setReload((n) => n + 1);

  // Runs a change outside a dialog, refreshes the meals, and reports the result in a toast.
  const run = async (action, successText, failText) => {
    try {
      await action();
      refresh();
      if (successText) toast(successText);
    } catch (err) {
      toast(apiErrorMessage(err, failText), 'danger');
    }
  };

  const openCreate = () => {
    setCreateError('');
    setCreateOpen(true);
  };

  // Errors stay in the dialog (e.g. "A lunch meal already exists for this date."), so the user can pick another type.
  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    setCreateError('');
    try {
      await mealsApi.create(sanitizeFormData({ date: `${date}T12:00:00Z`, meal_type: newType }));
      setCreateOpen(false);
      refresh();
      toast(`${capitalize(newType)} added.`);
    } catch (err) {
      setCreateError(apiErrorMessage(err, 'Could not add the meal. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  // Throws on failure: AddItemDialog shows the error and stays open.
  const handleAddItem = async (item, grams) => {
    const { meal, type } = addFor;
    await (type === 'product'
      ? mealsApi.addProduct(meal.id, { product_id: item.id, grams })
      : mealsApi.addDish(meal.id, { dish_id: item.id, grams }));
    setAddFor(null);
    refresh();
    toast(`${item.name} added.`);
  };

  const handleUpdateItem = (meal, item, grams) => run(
    () => (item.kind === 'product'
      ? mealsApi.updateProduct(meal.id, item.id, { grams })
      : mealsApi.updateDish(meal.id, item.id, { grams })),
    null,
    'Could not change the grams.',
  );

  const handleRemoveItem = (meal, item) => run(
    () => (item.kind === 'product' ? mealsApi.removeProduct(meal.id, item.id) : mealsApi.removeDish(meal.id, item.id)),
    `${item.name} removed.`,
    `Could not remove ${item.name}.`,
  );

  const handleDeleteMeal = async () => {
    const meal = deleteMeal;
    setDeleteMeal(null);
    await run(() => mealsApi.delete(meal.id), `${capitalize(meal.meal_type)} deleted.`, 'Could not delete the meal.');
  };

  const openSaveTemplate = (meal) => {
    setSaveFor(meal);
    setTemplateName('');
    setTemplateError('');
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!templateName.trim()) { setTemplateError('Enter a name for the template.'); return; }
    setBusy(true);
    try {
      await mealsApi.saveMeal(sanitizeFormData({ meal_id: saveFor.id, name: templateName.trim() }));
      setSaveFor(null);
      setSavedReload((n) => n + 1);
      toast(`Template "${templateName.trim()}" saved.`);
    } catch (err) {
      setTemplateError(apiErrorMessage(err, 'Could not save the template.'));
    } finally {
      setBusy(false);
    }
  };

  const openLoadTemplate = (template) => {
    setLoadFor(template);
    setLoadDate(localToday());
    setLoadType('breakfast');
    setLoadError('');
  };

  const handleLoadTemplate = async (e) => {
    e.preventDefault();
    setBusy(true);
    setLoadError('');
    try {
      await mealsApi.loadSaved(loadFor.id, sanitizeFormData({ date: `${loadDate}T12:00:00Z`, meal_type: loadType }));
      setLoadFor(null);
      setDate(loadDate);
      setFilterType('');
      setTab('daily');
      refresh();
      toast(`"${loadFor.name}" added as ${loadType}.`);
    } catch (err) {
      setLoadError(apiErrorMessage(err, 'Could not add the meal. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTemplate = async () => {
    const template = deleteTemplate;
    setDeleteTemplate(null);
    try {
      await mealsApi.deleteSaved(template.id);
      setSavedReload((n) => n + 1);
      toast(`Template "${template.name}" deleted.`);
    } catch (err) {
      toast(apiErrorMessage(err, 'Could not delete the template.'), 'danger');
    }
  };

  const meals = daily.meals;
  const dayCalories = sum(meals, 'total_calories') + sum(meals, 'ai_calories');

  return (
    <div className="grid gap-7">
      <PageTitle title="Meals" description="Log what you eat each day, or reuse a saved meal." />

      <Tabs label="Meals view" tabs={TABS} value={tab} onChange={setTab}>
        {tab === 'daily' ? (
          <div className="grid gap-7">
            <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
              <TextField
                label="Date"
                type="date"
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
                {...DATE_LIMITS}
                className="w-full sm:w-48"
              />
              <Select
                label="Meal type"
                options={TYPE_FILTER_OPTIONS}
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="w-full sm:w-48"
              />
            </div>

            {daily.view !== view ? (
              <div className="grid place-items-center pt-10"><Spinner label="Loading meals" /></div>
            ) : daily.failed ? (
              <Alert>Could not load the meals. Please reload the page.</Alert>
            ) : (
              <>
                <Window title={formatDay(date)} description={`${meals.length} ${meals.length === 1 ? 'meal' : 'meals'}`}>
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                    <StatTile plain value={Math.round(dayCalories).toLocaleString('en-US')} unit="kcal" />
                    <NutritionChips
                      proteins={sum(meals, 'total_proteins')}
                      fats={sum(meals, 'total_fats')}
                      carbohydrates={sum(meals, 'total_carbohydrates')}
                    />
                  </div>
                </Window>

                {meals.length === 0 ? (
                  <div className="grid justify-items-center gap-4 py-8 text-center">
                    <Text tone="muted">No meals logged for this day.</Text>
                    <Button variant="ghost" onClick={openCreate}>Add a meal</Button>
                  </div>
                ) : (
                  <div className="grid items-start gap-7 lg:grid-cols-2">
                    {meals.map((meal) => (
                      <MealWindow
                        key={meal.id}
                        meal={meal}
                        onAddItem={(m, type) => setAddFor({ meal: m, type })}
                        onUpdateItem={handleUpdateItem}
                        onRemoveItem={handleRemoveItem}
                        onAnalyze={setPhotoMeal}
                        onSaveTemplate={openSaveTemplate}
                        onDelete={setDeleteMeal}
                      />
                    ))}
                  </div>
                )}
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
            <Text tone="muted" size="sm">Use "Save as template" on a meal to reuse it later.</Text>
          </div>
        ) : (
          <div className="grid items-start gap-7 md:grid-cols-2 lg:grid-cols-3">
            {saved.items.map((t) => (
              <Window key={t.id} title={t.name}>
                <List label={`${t.name} items`}>
                  {[...(t.products || []), ...(t.dishes || [])].map((item, i) => (
                    <ListRow key={i} title={item.name} aside={<Text as="span" tone="muted" size="sm">{item.grams} g</Text>} />
                  ))}
                </List>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => openLoadTemplate(t)} aria-label={`Add as meal: ${t.name}`}>Add as meal</Button>
                  <Button size="sm" variant="danger" onClick={() => setDeleteTemplate(t)} aria-label={`Delete ${t.name}`}>
                    Delete
                  </Button>
                </div>
              </Window>
            ))}
          </div>
        )}
      </Tabs>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="New meal">
        <form onSubmit={handleCreate} className="grid gap-4">
          <Text tone="muted" size="sm">For {formatDay(date)}.</Text>
          <Select
            label="Meal type"
            options={TYPE_OPTIONS}
            value={newType}
            onChange={(e) => { setNewType(e.target.value); setCreateError(''); }}
          />
          {createError && <Alert>{createError}</Alert>}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={busy}>{busy ? 'Adding…' : 'Add meal'}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={Boolean(saveFor)} onClose={() => setSaveFor(null)} title="Save as template">
        <form onSubmit={handleSaveTemplate} noValidate className="grid gap-4">
          <TextField
            label="Template name"
            value={templateName}
            onChange={(e) => { setTemplateName(e.target.value); setTemplateError(''); }}
            required
            autoFocus
            maxLength={100}
          />
          {templateError && <Alert>{templateError}</Alert>}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSaveFor(null)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={busy}>{busy ? 'Saving…' : 'Save template'}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={Boolean(loadFor)} onClose={() => setLoadFor(null)} title={`Add "${loadFor?.name ?? ''}" as a meal`}>
        <form onSubmit={handleLoadTemplate} className="grid gap-4">
          <Select
            label="Meal type"
            options={TYPE_OPTIONS}
            value={loadType}
            onChange={(e) => { setLoadType(e.target.value); setLoadError(''); }}
          />
          <TextField
            label="Date"
            type="date"
            value={loadDate}
            onChange={(e) => { setLoadDate(e.target.value); setLoadError(''); }}
            required
            {...DATE_LIMITS}
          />
          {loadError && <Alert>{loadError}</Alert>}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setLoadFor(null)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={busy || !loadDate}>{busy ? 'Adding…' : 'Add meal'}</Button>
          </div>
        </form>
      </Dialog>

      {addFor && <AddItemDialog type={addFor.type} onClose={() => setAddFor(null)} onAdd={handleAddItem} />}

      {photoMeal && (
        <PhotoAnalyzeDialog
          meal={photoMeal}
          onClose={() => setPhotoMeal(null)}
          onApplied={() => { setPhotoMeal(null); refresh(); toast('AI estimate saved.'); }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteMeal)}
        title="Delete meal"
        message={`Delete this ${deleteMeal?.meal_type ?? ''} and all its items? This cannot be undone.`}
        onConfirm={handleDeleteMeal}
        onCancel={() => setDeleteMeal(null)}
      />
      <ConfirmDialog
        open={Boolean(deleteTemplate)}
        title="Delete template"
        message={`Delete the template "${deleteTemplate?.name ?? ''}"? Meals made from it stay.`}
        onConfirm={handleDeleteTemplate}
        onCancel={() => setDeleteTemplate(null)}
      />
    </div>
  );
}
