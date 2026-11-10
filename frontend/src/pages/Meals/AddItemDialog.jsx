import { useEffect, useRef, useState } from 'react';
import { productsApi } from '../../api/products';
import { dishesApi } from '../../api/dishes';
import { apiErrorMessage } from '../../utils/apiErrors';
import { Alert, Button, ChoiceList, Dialog, TextField } from '../../ui-kit';

const SEARCH = { product: productsApi.list, dish: dishesApi.list };

/**
 * Search for a product or dish, pick one, enter grams.
 * Rendered only while open, so every opening starts empty.
 * onAdd(item, grams) returns a promise; if it fails, the error shows here and the dialog stays open.
 */
export default function AddItemDialog({ type, onClose, onAdd }) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [finished, setFinished] = useState(''); // the search whose answer arrived
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [grams, setGrams] = useState('100');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const requestId = useRef(0);

  // Wait until typing pauses before searching.
  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 400);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!search) return;
    const id = ++requestId.current;
    SEARCH[type]({ search })
      .then((res) => {
        if (id !== requestId.current) return;
        const data = res.data;
        setResults(Array.isArray(data) ? data : data?.results || []);
        setFailed(false);
      })
      .catch(() => { if (id === requestId.current) setFailed(true); })
      .finally(() => { if (id === requestId.current) setFinished(search); });
  }, [search, type]);

  const searching = search !== '' && finished !== search;
  const visible = search ? results : [];
  const selected = visible.find((r) => r.id === selectedId) || null;
  const noun = type === 'product' ? 'product' : 'dish';

  const emptyText = !search
    ? `Type a ${noun} name to search.`
    : searching ? 'Searching…'
    : failed ? 'Search failed. Please try again.'
    : `No ${noun === 'dish' ? 'dishes' : 'products'} found.`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const g = Number(grams);
    if (!selected) { setError(`Pick a ${noun} from the list.`); return; }
    if (!Number.isInteger(g) || g < 1 || g > 9999) { setError('Grams must be a whole number from 1 to 9999.'); return; }
    setSaving(true);
    try {
      await onAdd(selected, g);
    } catch (err) {
      setError(apiErrorMessage(err, `Could not add the ${noun}. Please try again.`));
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={onClose} title={`Add ${noun}`}>
      <form onSubmit={handleSubmit} noValidate className="grid gap-4">
        <TextField
          label="Search"
          type="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setError(''); }}
          autoFocus
          maxLength={100}
        />
        <ChoiceList
          label="Results"
          options={visible.map((r) => ({
            value: r.id,
            label: r.name,
            description: `${Math.round(r.calories ?? 0)} kcal / 100 g`,
          }))}
          value={selectedId}
          onChange={(id) => { setSelectedId(id); setError(''); }}
          empty={emptyText}
        />
        <TextField
          label="Grams"
          type="number"
          value={grams}
          onChange={(e) => { setGrams(e.target.value); setError(''); }}
          min={1}
          max={9999}
          step={1}
          className="sm:w-40"
        />
        {error && <Alert>{error}</Alert>}
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button type="submit" size="sm" disabled={saving}>{saving ? 'Adding…' : `Add ${noun}`}</Button>
        </div>
      </form>
    </Dialog>
  );
}
