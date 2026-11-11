import { useEffect, useState } from 'react';
import { productsApi } from '../../api/products';
import { sanitizeFormData } from '../../utils/sanitize';
import { apiErrorMessage } from '../../utils/apiErrors';
import { useAuth } from '../../contexts/auth';
import { useFab } from '../../contexts/fab';
import { useToast } from '../../contexts/toast';
import NutritionChips from '../../components/common/NutritionChips';
import {
  Alert, Button, Checkbox, Chip, ConfirmDialog, Dialog, FileField, PageTitle, Pagination, SegmentedControl, Spinner, Text,
  TextArea, TextField, Window,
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
const EMPTY = { name: '', description: '', calories: '', proteins: '', fats: '', carbohydrates: '', photo: null, is_public: false };
const SHOW_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'false', label: 'Mine' },
  { value: 'true', label: 'System' },
];

// "120" or "120.7" → "120"; anything else (empty, negative, text) → null, so the filter is not sent.
const wholeNumber = (v) => (v !== '' && Number(v) >= 0 ? String(Math.trunc(Number(v))) : null);

function ProductWindow({ product, isMine, onEdit, onDelete }) {
  return (
    <Window
      title={product.name}
      action={
        product.owner_id == null ? <Chip>System</Chip>
        : product.is_public ? <Chip tone="system">Public</Chip>
        : null
      }
    >
      {product.photo && (
        <img src={product.photo} alt="" loading="lazy" className="mb-3 aspect-video w-full border border-system/16 object-cover" />
      )}
      {product.description && <Text tone="muted" size="sm" className="mb-3 line-clamp-2">{product.description}</Text>}
      <NutritionChips
        calories={product.calories}
        proteins={product.proteins}
        fats={product.fats}
        carbohydrates={product.carbohydrates}
      />
      {isMine && (
        <div className="mt-4 flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => onEdit(product)} aria-label={`Edit ${product.name}`}>Edit</Button>
          <Button size="sm" variant="danger" onClick={() => onDelete(product)} aria-label={`Delete ${product.name}`}>Delete</Button>
        </div>
      )}
    </Window>
  );
}

export default function ProductsPage() {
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
  const [deleteTarget, setDeleteTarget] = useState(null);

  const min = wholeNumber(calMin);
  const max = wholeNumber(calMax);
  const view = [page, search, min, max, show].join('|');

  // Wait until typing pauses before searching.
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
    productsApi.list(params)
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
      calories: item.calories ?? '',
      proteins: item.proteins ?? '',
      fats: item.fats ?? '',
      carbohydrates: item.carbohydrates ?? '',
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

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) { setFormError('Name is required.'); return; }
    const bad = NUTRIENTS.find(([key]) => form[key] !== '' && !(Number(form[key]) >= 0));
    if (bad) { setFormError(`${bad[1]} must be a number, 0 or more.`); return; }

    const fields = { name: form.name.trim(), description: form.description, is_public: form.is_public };
    for (const [key] of NUTRIENTS) if (form[key] !== '') fields[key] = Number(form[key]);
    const safe = sanitizeFormData(fields);

    let payload = safe;
    if (form.photo) {
      payload = new FormData();
      Object.entries(safe).forEach(([k, v]) => payload.append(k, v));
      payload.append('photo', form.photo);
    }

    setSaving(true);
    try {
      if (editItem) await productsApi.update(editItem.id, payload);
      else await productsApi.create(payload);
      setDialogOpen(false);
      refresh();
      toast(`Product "${fields.name}" ${editItem ? 'updated' : 'created'}.`);
    } catch (err) {
      setFormError(apiErrorMessage(err, 'Could not save the product. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await productsApi.delete(target.id);
      // The last item of a page is gone: show the page before it.
      if (result.items.length === 1 && page > 1) setPage(page - 1);
      else refresh();
      toast(`Product "${target.name}" deleted.`);
    } catch (err) {
      toast(apiErrorMessage(err, 'Could not delete the product. Please try again.'), 'danger');
    }
  };

  const pageCount = Math.max(1, Math.ceil(result.count / PAGE_SIZE));
  const filtered = Boolean(search || min !== null || max !== null || show);

  return (
    <div className="grid gap-7">
      <PageTitle title="Products" description={"Values are per 100\u00a0g. System products are shared with everyone."} />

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
        <div className="grid place-items-center pt-10"><Spinner label="Loading products" /></div>
      ) : result.failed ? (
        <Alert>Could not load the products. Please reload the page.</Alert>
      ) : result.items.length === 0 ? (
        <div className="grid justify-items-center gap-4 py-12 text-center">
          <Text tone="muted">{filtered ? 'No products match these filters.' : 'No products yet.'}</Text>
          {!filtered && <Button variant="ghost" onClick={openCreate}>Add your first product</Button>}
        </div>
      ) : (
        <>
          <div className="grid items-start gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((p) => (
              <ProductWindow
                key={p.id}
                product={p}
                isMine={user != null && p.owner_id === user.id}
                onEdit={openEdit}
                onDelete={setDeleteTarget}
              />
            ))}
          </div>
          <Pagination page={page} pageCount={pageCount} onChange={setPage} label="Product pages" />
        </>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} title={editItem ? 'Edit product' : 'New product'}>
        <form onSubmit={handleSave} noValidate className="grid gap-4">
          <TextField label="Name" value={form.name} onChange={setField('name')} required maxLength={255} autoFocus />
          <TextArea label="Description" value={form.description} onChange={setField('description')} rows={2} maxLength={1000} />
          <fieldset className="m-0 grid min-w-0 gap-4 border-0 p-0">
            <legend className="mb-2 p-0 font-display text-sm text-mist">Per 100 g</legend>
            <div className="grid grid-cols-2 gap-4">
              {NUTRIENTS.map(([key, label]) => (
                <TextField key={key} label={label} type="number" min={0} step="any" value={form[key]} onChange={setField(key)} />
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
            description="Other users can see this product and add it to their meals."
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
        title="Delete product"
        message={`Delete "${deleteTarget?.name ?? ''}"? Meals that already use it keep their values.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
