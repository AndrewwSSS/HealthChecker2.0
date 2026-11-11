import { useEffect, useState } from 'react';
import { dishesApi } from '../../api/dishes';
import { productsApi } from '../../api/products';
import { sanitizeFormData } from '../../utils/sanitize';
import { apiErrorMessage } from '../../utils/apiErrors';
import { useAuth } from '../../contexts/auth';
import { useFab } from '../../contexts/fab';
import { useToast } from '../../contexts/toast';
import NutritionChips from '../../components/common/NutritionChips';
import {
  Alert, Button, Checkbox, CheckboxList, Chip, ConfirmDialog, Dialog, FileField, PageTitle, Pagination, SegmentedControl,
  Spinner, Text, TextArea, TextField, Window,
} from '../../ui-kit';

const PAGE_SIZE = 12;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';
const NUTRIENTS = [
  ['calories', 'Calories (kcal)'],
  ['proteins', 'Protein (g)'],
  ['fats', 'Fat (g)'],
  ['carbohydrates', 'Carbs (g)'],
];
const EMPTY = {
  name: '', description: '', receipt: '',
  calories: '', proteins: '', fats: '', carbohydrates: '',
  ingredients: [], // [{ id, name }]
  photo: null,
  is_public: false,
};
const SHOW_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'false', label: 'Mine' },
  { value: 'true', label: 'System' },
];

// "120" or "120.7" → "120"; anything else (empty, negative, text) → null, so the filter is not sent.
const wholeNumber = (v) => (v !== '' && Number(v) >= 0 ? String(Math.trunc(Number(v))) : null);
const asList = (data) => (Array.isArray(data) ? data : data?.results || []);

function DishWindow({ dish, isMine, onEdit, onDelete }) {
  const ingredients = (dish.products || []).map((p) => p.name).join(', ');
  return (
    <Window
      title={dish.name}
      action={
        dish.owner_id == null ? <Chip>System</Chip>
        : dish.is_public ? <Chip tone="system">Public</Chip>
        : null
      }
    >
      {dish.photo && (
        <img src={dish.photo} alt="" loading="lazy" className="mb-3 aspect-video w-full border border-system/16 object-cover" />
      )}
      {dish.description && <Text tone="muted" size="sm" className="mb-3 line-clamp-2">{dish.description}</Text>}
      <NutritionChips calories={dish.calories} proteins={dish.proteins} fats={dish.fats} carbohydrates={dish.carbohydrates} />
      {ingredients && <Text tone="muted" size="sm" className="mt-3 line-clamp-2">With {ingredients}</Text>}
      {isMine && (
        <div className="mt-4 flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => onEdit(dish)} aria-label={`Edit ${dish.name}`}>Edit</Button>
          <Button size="sm" variant="danger" onClick={() => onDelete(dish)} aria-label={`Delete ${dish.name}`}>Delete</Button>
        </div>
      )}
    </Window>
  );
}

/** Search products and tick the ones the dish contains. Picked ones stay at the top. */
function IngredientPicker({ value, onChange }) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [found, setFound] = useState({ search: null, items: [], failed: false });

  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 400);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!search) return undefined;
    let cancelled = false;
    productsApi.list({ search, limit: 20 })
      .then((res) => ({ items: asList(res.data), failed: false }))
      .catch(() => ({ items: [], failed: true }))
      .then((r) => { if (!cancelled) setFound({ search, ...r }); });
    return () => { cancelled = true; };
  }, [search]);

  const pickedIds = value.map((p) => p.id);
  const results = search && found.search === search ? found.items.filter((p) => !pickedIds.includes(p.id)) : [];
  const options = [...value, ...results].map((p) => ({
    value: p.id,
    label: p.name,
    description: p.calories != null ? `${Math.round(p.calories)} kcal / 100 g` : undefined,
  }));
  const byId = new Map([...value, ...results].map((p) => [p.id, p]));

  const emptyText = !search ? 'Search for a product to add it.'
    : found.search !== search ? 'Searching…'
    : found.failed ? 'Search failed. Please try again.'
    : 'No products found.';

  return (
    <div className="grid gap-2">
      <TextField label="Find ingredients" type="search" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={100} />
      <CheckboxList
        label={`Ingredients (${value.length} picked)`}
        options={options}
        values={pickedIds}
        onChange={(ids) => onChange(ids.map((id) => byId.get(id)).filter(Boolean).map(({ id, name, calories }) => ({ id, name, calories })))}
        empty={emptyText}
      />
    </div>
  );
}

export default function DishesPage() {
  const { user } = useAuth();
  const toast = useToast();

  // Filters. Changing one goes back to page 1.
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [calMin, setCalMin] = useState('');
  const [calMax, setCalMax] = useState('');
  const [show, setShow] = useState('');
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState({ view: null, items: [], count: 0, failed: false });

  // Dialogs
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const min = wholeNumber(calMin);
  const max = wholeNumber(calMax);
  const view = [page, search, min, max, show].join('|');

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    const params = { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE };
    if (search) params.search = search;
    if (min !== null) params.calories_min = min;
    if (max !== null) params.calories_max = max;
    if (show) params.is_system = show;
    dishesApi.list(params)
      .then((res) => {
        const data = res.data;
        return Array.isArray(data)
          ? { items: data, count: data.length, failed: false }
          : { items: data?.results || [], count: data?.count || 0, failed: false };
      })
      .catch(() => ({ items: [], count: 0, failed: true }))
      .then((r) => { if (!cancelled) setResult({ view: [page, search, min, max, show].join('|'), ...r }); });
    return () => { cancelled = true; };
  }, [page, search, min, max, show, reload]);

  const filterChange = (setter) => (value) => { setter(value); setPage(1); };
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
      receipt: item.receipt || '',
      calories: item.calories ?? '',
      proteins: item.proteins ?? '',
      fats: item.fats ?? '',
      carbohydrates: item.carbohydrates ?? '',
      ingredients: item.products || [],
      photo: null,
      is_public: Boolean(item.is_public),
    });
    setFormError('');
    setDialogOpen(true);
  };

  const setField = (name) => (e) => { setForm((p) => ({ ...p, [name]: e.target.value })); setFormError(''); };

  const choosePhoto = (e) => {
    const file = e.target.files[0] || null;
    if (file && file.size > MAX_PHOTO_BYTES) {
      setForm((p) => ({ ...p, photo: null }));
      setFormError('The photo must be 10 MB or smaller.');
      return;
    }
    setForm((p) => ({ ...p, photo: file }));
    setFormError('');
  };

  // AI reads the saved dish (name, description, recipe, ingredients), so it works only when editing.
  const handleSuggest = async () => {
    setSuggesting(true);
    setFormError('');
    try {
      const { data } = await dishesApi.suggestNutrition(editItem.id);
      setForm((p) => ({
        ...p,
        calories: data.calories ?? p.calories,
        proteins: data.proteins ?? p.proteins,
        fats: data.fats ?? p.fats,
        carbohydrates: data.carbohydrates ?? p.carbohydrates,
      }));
    } catch (err) {
      setFormError(apiErrorMessage(err, 'The AI suggestion failed. Please try again.'));
    } finally {
      setSuggesting(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) { setFormError('Name is required.'); return; }
    // The server stores whole numbers and needs all four values.
    const bad = NUTRIENTS.find(([key]) => !/^\d+$/.test(String(form[key]).trim()));
    if (bad) { setFormError(`${bad[1]} must be a whole number, 0 or more.`); return; }

    const fields = sanitizeFormData({
      name: form.name.trim(),
      description: form.description,
      receipt: form.receipt,
      is_public: form.is_public,
      ...Object.fromEntries(NUTRIENTS.map(([key]) => [key, Number(form[key])])),
    });
    // IDs are numbers, so they don't need cleaning.
    const data = { ...fields, product_ids: form.ingredients.map((p) => p.id) };

    setSaving(true);
    try {
      const { data: saved } = editItem ? await dishesApi.update(editItem.id, data) : await dishesApi.create(data);
      setDialogOpen(false);
      refresh();
      if (form.photo) {
        // Separate request: a photo needs a file upload, and the data above stays plain JSON.
        // The dish is already saved here, so a failure must not lead to saving it twice.
        try {
          const upload = new FormData();
          upload.append('photo', form.photo);
          await dishesApi.update(saved?.id ?? editItem.id, upload);
          refresh();
        } catch (err) {
          toast(`Dish "${fields.name}" saved, but the photo upload failed: ${apiErrorMessage(err, 'please try again.')}`, 'danger');
          return;
        }
      }
      toast(`Dish "${fields.name}" ${editItem ? 'updated' : 'created'}.`);
    } catch (err) {
      setFormError(apiErrorMessage(err, 'Could not save the dish. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await dishesApi.delete(target.id);
      if (result.items.length === 1 && page > 1) setPage(page - 1);
      else refresh();
      toast(`Dish "${target.name}" deleted.`);
    } catch (err) {
      toast(apiErrorMessage(err, 'Could not delete the dish. Please try again.'), 'danger');
    }
  };

  const pageCount = Math.max(1, Math.ceil(result.count / PAGE_SIZE));
  const filtered = Boolean(search || min !== null || max !== null || show);

  return (
    <div className="grid gap-7">
      <PageTitle title="Dishes" description={"Recipes made from products. Values are per 100\u00a0g."} />

      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <TextField
          label="Search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={100}
          className="w-full sm:w-72"
        />
        <div className="flex gap-3">
          <TextField label="Min kcal" type="number" min={0} step={1} value={calMin}
            onChange={(e) => filterChange(setCalMin)(e.target.value)} className="w-28" />
          <TextField label="Max kcal" type="number" min={0} step={1} value={calMax}
            onChange={(e) => filterChange(setCalMax)(e.target.value)} className="w-28" />
        </div>
        <SegmentedControl label="Show" options={SHOW_OPTIONS} value={show} onChange={filterChange(setShow)} className="pb-1" />
      </div>

      {result.view !== view ? (
        <div className="grid place-items-center pt-10"><Spinner label="Loading dishes" /></div>
      ) : result.failed ? (
        <Alert>Could not load the dishes. Please reload the page.</Alert>
      ) : result.items.length === 0 ? (
        <div className="grid justify-items-center gap-4 py-12 text-center">
          <Text tone="muted">{filtered ? 'No dishes match these filters.' : 'No dishes yet.'}</Text>
          {!filtered && <Button variant="ghost" onClick={openCreate}>Add your first dish</Button>}
        </div>
      ) : (
        <>
          <div className="grid items-start gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((d) => (
              <DishWindow
                key={d.id}
                dish={d}
                isMine={user != null && d.owner_id === user.id}
                onEdit={openEdit}
                onDelete={setDeleteTarget}
              />
            ))}
          </div>
          <Pagination page={page} pageCount={pageCount} onChange={setPage} label="Dish pages" />
        </>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} title={editItem ? 'Edit dish' : 'New dish'}>
        <form onSubmit={handleSave} noValidate className="grid gap-4">
          <TextField label="Name" value={form.name} onChange={setField('name')} required maxLength={255} autoFocus />
          <TextArea label="Description" value={form.description} onChange={setField('description')} rows={2} maxLength={1000} />
          <TextArea label="Recipe" value={form.receipt} onChange={setField('receipt')} rows={4} maxLength={5000} />
          <IngredientPicker value={form.ingredients} onChange={(ingredients) => setForm((p) => ({ ...p, ingredients }))} />
          <fieldset className="m-0 grid min-w-0 gap-4 border-0 p-0">
            <legend className="mb-2 p-0 font-display text-sm text-mist">Per 100 g, whole numbers</legend>
            {editItem && (
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm" variant="ghost" onClick={handleSuggest} disabled={suggesting}>
                  {suggesting ? 'Asking AI…' : 'Suggest with AI'}
                </Button>
                <Text as="span" tone="muted" size="sm">Uses the saved dish. Check the values before saving.</Text>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              {NUTRIENTS.map(([key, label]) => (
                <TextField key={key} label={label} type="number" min={0} step={1} value={form[key]} onChange={setField(key)} required />
              ))}
            </div>
          </fieldset>
          <FileField
            label={editItem?.photo ? 'Replace photo' : 'Add photo'}
            accept={PHOTO_TYPES}
            file={form.photo}
            onChange={choosePhoto}
          />
          <Checkbox
            label="Public"
            description="Other users can see this dish and add it to their meals."
            checked={form.is_public}
            onChange={(e) => setForm((p) => ({ ...p, is_public: e.target.checked }))}
          />
          {formError && <Alert>{formError}</Alert>}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete dish"
        message={`Delete "${deleteTarget?.name ?? ''}"? Meals that already use it keep their values.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
