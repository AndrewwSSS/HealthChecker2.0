import { useEffect, useRef, useState } from 'react';
import {
  Box, Button, Card, CardContent, CardActions,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, Grid, Typography, CircularProgress, Alert,
  InputAdornment, IconButton, Stack, Pagination, Chip,
  Autocomplete, Menu, MenuItem, ListItemIcon,
  ToggleButtonGroup, ToggleButton
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { dishesApi } from '../../api/dishes';
import { productsApi } from '../../api/products';
import { sanitizeFormData } from '../../utils/sanitize';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import MacroBadges from '../../components/common/MacroBadges';
import { useFab } from '../../contexts/FabContext';

const EMPTY = {
  name: '', description: '', receipt: '',
  calories: '', proteins: '', fats: '', carbohydrates: '',
  is_public: false, photo: null, product_ids: [],
};

export default function DishesPage() {
  const [dishes, setDishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inputValue, setInputValue] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [calMin, setCalMin] = useState('');
  const [calMax, setCalMax] = useState('');
  const [isSystem, setIsSystem] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [menu, setMenu] = useState({ anchorEl: null, item: null });

  const openMenu = (e, item) => { e.stopPropagation(); setMenu({ anchorEl: e.currentTarget, item }); };
  const closeMenu = () => setMenu({ anchorEl: null, item: null });
  const [alert, setAlert] = useState('');
  const [allProducts, setAllProducts] = useState([]);

  const PAGE_SIZE = 10;

  const load = async (p = page, q = search, cMin = calMin, cMax = calMax, sys = isSystem) => {
    setLoading(true);
    try {
      const params = { limit: PAGE_SIZE, offset: (p - 1) * PAGE_SIZE };
      if (q) params.search = q;
      if (cMin !== '') params.calories_min = cMin;
      if (cMax !== '') params.calories_max = cMax;
      if (sys !== '') params.is_system = sys;
      const res = await dishesApi.list(params);
      const data = res.data;
      if (data.results) {
        setDishes(data.results);
        setTotalPages(Math.ceil((data.count || 1) / PAGE_SIZE));
      } else {
        setDishes(Array.isArray(data) ? data : []);
        setTotalPages(1);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadProducts = async () => {
    try {
      const res = await productsApi.list({ page_size: 200 });
      const data = res.data;
      setAllProducts(data.results || (Array.isArray(data) ? data : []));
    } catch { /* ignore */ }
  };

  const isFirst = useRef(true);

  useEffect(() => { loadProducts(); }, []);

  // Debounce text input → search query
  useEffect(() => {
    const t = setTimeout(() => setSearch(inputValue), 400);
    return () => clearTimeout(t);
  }, [inputValue]);

  // Filters changed → reset to page 1
  useEffect(() => {
    if (isFirst.current) { isFirst.current = false; return; }
    setPage(1);
  }, [search, calMin, calMax, isSystem]);

  // Load whenever page or filters change
  useEffect(() => {
    load(page, search, calMin, calMax, isSystem);
  }, [page, search, calMin, calMax, isSystem]);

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
      is_public: item.is_public || false,
      photo: null,
      product_ids: item.products?.map((p) => p.id || p) || [],
    });
    setFormError('');
    setDialogOpen(true);
  };

  const handleFormChange = (e) => {
    const { name, value, type, files } = e.target;
    if (type === 'file') {
      setForm((p) => ({ ...p, photo: files[0] || null }));
    } else {
      setForm((p) => ({ ...p, [name]: value }));
    }
  };

  const handleSuggest = async () => {
    if (!editItem) return;
    setSuggesting(true);
    try {
      const res = await dishesApi.suggestNutrition(editItem.id);
      const d = res.data;
      setForm((p) => ({
        ...p,
        calories: d.calories ?? p.calories,
        proteins: d.proteins ?? p.proteins,
        fats: d.fats ?? p.fats,
        carbohydrates: d.carbohydrates ?? p.carbohydrates,
      }));
    } catch {
      setFormError('AI suggestion failed.');
    } finally {
      setSuggesting(false);
    }
  };

  const handleSave = async () => {
    setFormError('');
    if (!form.name.trim()) { setFormError('Name is required.'); return; }

    const safe = sanitizeFormData({
      name: form.name,
      description: form.description,
      receipt: form.receipt,
      calories: form.calories !== '' ? Number(form.calories) : undefined,
      proteins: form.proteins !== '' ? Number(form.proteins) : undefined,
      fats: form.fats !== '' ? Number(form.fats) : undefined,
      carbohydrates: form.carbohydrates !== '' ? Number(form.carbohydrates) : undefined,
      is_public: form.is_public,
      product_ids: form.product_ids,
    });

    let payload;
    if (form.photo) {
      payload = new FormData();
      Object.entries(safe).forEach(([k, v]) => {
        if (v === undefined) return;
        if (Array.isArray(v)) v.forEach((item) => payload.append(k, item));
        else payload.append(k, v);
      });
      payload.append('photo', form.photo);
    } else {
      payload = safe;
    }

    setSaving(true);
    try {
      if (editItem) {
        await dishesApi.update(editItem.id, payload);
      } else {
        await dishesApi.create(payload);
      }
      setDialogOpen(false);
      load(page, search);
      setAlert(editItem ? 'Dish updated.' : 'Dish created.');
      setTimeout(() => setAlert(''), 3000);
    } catch (err) {
      const data = err.response?.data;
      setFormError(data ? Object.values(data).flat().join(' ') : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await dishesApi.delete(deleteTarget.id);
      setDeleteTarget(null);
      load(page, search);
      setAlert('Dish deleted.');
      setTimeout(() => setAlert(''), 3000);
    } catch {
      setAlert('Failed to delete.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  return (
    <Box>
      {alert && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setAlert('')}>{alert}</Alert>}

      <Box sx={{ mb: 3, display: 'flex', flexWrap: 'wrap', gap: 1.5, justifyContent: 'center', alignItems: 'center' }}>
        <TextField
          placeholder="Search dishes…"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          size="small"
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
          sx={{ width: 560 }}
        />
        <TextField
          label="Cal min" type="number" size="small" value={calMin}
          onChange={(e) => setCalMin(e.target.value)}
          inputProps={{ min: 0 }} sx={{ width: 100 }}
        />
        <TextField
          label="Cal max" type="number" size="small" value={calMax}
          onChange={(e) => setCalMax(e.target.value)}
          inputProps={{ min: 0 }} sx={{ width: 100 }}
        />
        <ToggleButtonGroup
          size="small" exclusive
          value={isSystem}
          onChange={(_, v) => setIsSystem(v ?? '')}
        >
          <ToggleButton value="">All</ToggleButton>
          <ToggleButton value="false">Mine</ToggleButton>
          <ToggleButton value="true">System</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {loading ? (
        <Box display="flex" justifyContent="center" pt={6}><CircularProgress /></Box>
      ) : dishes.length === 0 ? (
        <Typography color="text.secondary">No dishes found.</Typography>
      ) : (
        <>
          <Grid container spacing={2}>
            {dishes.map((d) => (
              <Grid size={{ xs: 12, sm: 6, md: 4 }} key={d.id}>
                <Card sx={{
                  height: '100%', display: 'flex', flexDirection: 'column',
                  position: 'relative',
                  '& .card-actions': { opacity: 0, transition: 'opacity 0.15s' },
                  '&:hover .card-actions': { opacity: 1 },
                }}>
                  <Box className="card-actions" sx={{ position: 'absolute', top: 4, right: 4, zIndex: 1 }}>
                    <IconButton size="small" onClick={(e) => openMenu(e, d)} aria-label="dish actions">
                      <MoreVertIcon fontSize="small" />
                    </IconButton>
                  </Box>
                  <CardContent sx={{ flex: 1 }}>
                    <Box display="flex" alignItems="flex-start" justifyContent="space-between" mb={1}>
                      <Typography variant="subtitle1" fontWeight={600}>{d.name}</Typography>
                      {d.is_public && <Chip label="Public" size="small" color="primary" />}
                    </Box>
                    {d.description && (
                      <Typography variant="body2" color="text.secondary" mb={1} noWrap>
                        {d.description}
                      </Typography>
                    )}
                    <MacroBadges calories={d.calories} proteins={d.proteins} fats={d.fats} carbohydrates={d.carbohydrates} />
                    {d.products?.length > 0 && (
                      <Box mt={1}>
                        <Typography variant="caption" color="text.secondary">
                          {d.products.length} ingredient(s)
                        </Typography>
                      </Box>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
          {totalPages > 1 && (
            <Box display="flex" justifyContent="center" mt={3}>
              <Pagination count={totalPages} page={page} onChange={(_, p) => setPage(p)} color="primary" />
            </Box>
          )}
        </>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editItem ? 'Edit Dish' : 'New Dish'}</DialogTitle>
        <DialogContent>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <Stack spacing={2} mt={1}>
            <TextField label="Name" name="name" value={form.name} onChange={handleFormChange} required inputProps={{ maxLength: 255 }} />
            <TextField label="Description" name="description" value={form.description} onChange={handleFormChange} multiline rows={2} inputProps={{ maxLength: 1000 }} />
            <TextField label="Recipe / Instructions" name="receipt" value={form.receipt} onChange={handleFormChange} multiline rows={3} inputProps={{ maxLength: 5000 }} />

            <Autocomplete
              multiple
              options={allProducts}
              getOptionLabel={(o) => o.name || ''}
              value={allProducts.filter((p) => form.product_ids.includes(p.id))}
              onChange={(_, value) => setForm((p) => ({ ...p, product_ids: value.map((v) => v.id) }))}
              renderInput={(params) => <TextField {...params} label="Ingredients (products)" />}
            />

            <Box display="flex" alignItems="center" gap={1}>
              <Typography variant="body2" color="text.secondary" flex={1}>Nutrition per 100g</Typography>
              {editItem && (
                <Button size="small" startIcon={<AutoAwesomeIcon />} onClick={handleSuggest} disabled={suggesting}>
                  {suggesting ? 'Suggesting…' : 'AI Suggest'}
                </Button>
              )}
            </Box>
            <Grid container spacing={2}>
              {['calories', 'proteins', 'fats', 'carbohydrates'].map((field) => (
                <Grid size={{ xs: 6 }} key={field}>
                  <TextField
                    label={field.charAt(0).toUpperCase() + field.slice(1)}
                    name={field} value={form[field]}
                    onChange={handleFormChange} type="number"
                    inputProps={{ min: 0, max: 99999 }} fullWidth
                  />
                </Grid>
              ))}
            </Grid>
            <Button variant="outlined" component="label" fullWidth>
              {form.photo ? form.photo.name : 'Upload Photo (optional)'}
              <input type="file" hidden accept="image/*" onChange={handleFormChange} name="photo" />
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <Menu anchorEl={menu.anchorEl} open={Boolean(menu.anchorEl)} onClose={closeMenu}>
        <MenuItem onClick={() => { closeMenu(); openEdit(menu.item); }}>
          <ListItemIcon><EditIcon fontSize="small" /></ListItemIcon>
          Edit
        </MenuItem>
        <MenuItem onClick={() => { closeMenu(); setDeleteTarget(menu.item); }} sx={{ color: 'error.main' }}>
          <ListItemIcon><DeleteIcon fontSize="small" color="error" /></ListItemIcon>
          Delete
        </MenuItem>
      </Menu>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Dish"
        message={`Delete "${deleteTarget?.name}"? This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}
