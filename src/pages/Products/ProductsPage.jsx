import { useEffect, useRef, useState } from 'react';
import {
  Box, Button, Card, CardContent, CardMedia, CardActions,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, Grid, Typography, CircularProgress, Alert,
  InputAdornment, IconButton, Chip, Stack, Pagination,
  Menu, MenuItem, ListItemIcon, Select, FormControl, InputLabel,
  ToggleButtonGroup, ToggleButton
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { productsApi } from '../../api/products';
import { sanitizeFormData } from '../../utils/sanitize';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import MacroBadges from '../../components/common/MacroBadges';
import { useFab } from '../../contexts/FabContext';

const EMPTY = { name: '', description: '', calories: '', proteins: '', fats: '', carbohydrates: '', is_public: false, photo: null };

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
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
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [alert, setAlert] = useState('');
  const [menu, setMenu] = useState({ anchorEl: null, item: null });

  const openMenu = (e, item) => { e.stopPropagation(); setMenu({ anchorEl: e.currentTarget, item }); };
  const closeMenu = () => setMenu({ anchorEl: null, item: null });

  const PAGE_SIZE = 12;

  const load = async (p = page, q = search, cMin = calMin, cMax = calMax, sys = isSystem) => {
    setLoading(true);
    try {
      const params = { limit: PAGE_SIZE, offset: (p - 1) * PAGE_SIZE };
      if (q) params.search = q;
      if (cMin !== '') params.calories_min = cMin;
      if (cMax !== '') params.calories_max = cMax;
      if (sys !== '') params.is_system = sys;
      const res = await productsApi.list(params);
      const data = res.data;
      if (data.results) {
        setProducts(data.results);
        setTotalPages(Math.ceil((data.count || 1) / PAGE_SIZE));
      } else {
        setProducts(Array.isArray(data) ? data : []);
        setTotalPages(1);
      }
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  // Debounce text input → search query
  useEffect(() => {
    const t = setTimeout(() => setSearch(inputValue), 400);
    return () => clearTimeout(t);
  }, [inputValue]);

  const isFirst = useRef(true);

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
      calories: item.calories ?? '',
      proteins: item.proteins ?? '',
      fats: item.fats ?? '',
      carbohydrates: item.carbohydrates ?? '',
      is_public: item.is_public || false,
      photo: null,
    });
    setFormError('');
    setDialogOpen(true);
  };

  const handleFormChange = (e) => {
    const { name, value, type, checked, files } = e.target;
    if (type === 'file') {
      setForm((p) => ({ ...p, photo: files[0] || null }));
    } else if (type === 'checkbox') {
      setForm((p) => ({ ...p, [name]: checked }));
    } else {
      setForm((p) => ({ ...p, [name]: value }));
    }
  };

  const handleSave = async () => {
    setFormError('');
    if (!form.name.trim()) { setFormError('Name is required.'); return; }
    if (form.calories !== '' && isNaN(Number(form.calories))) { setFormError('Calories must be a number.'); return; }

    const safe = sanitizeFormData({
      name: form.name,
      description: form.description,
      calories: form.calories !== '' ? Number(form.calories) : undefined,
      proteins: form.proteins !== '' ? Number(form.proteins) : undefined,
      fats: form.fats !== '' ? Number(form.fats) : undefined,
      carbohydrates: form.carbohydrates !== '' ? Number(form.carbohydrates) : undefined,
      is_public: form.is_public,
    });

    let payload;
    if (form.photo) {
      payload = new FormData();
      Object.entries(safe).forEach(([k, v]) => {
        if (v !== undefined) payload.append(k, v);
      });
      payload.append('photo', form.photo);
    } else {
      payload = safe;
    }

    setSaving(true);
    try {
      if (editItem) {
        await productsApi.update(editItem.id, payload);
      } else {
        await productsApi.create(payload);
      }
      setDialogOpen(false);
      load(page, search);
      setAlert(editItem ? 'Product updated.' : 'Product created.');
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
      await productsApi.delete(deleteTarget.id);
      setDeleteTarget(null);
      load(page, search);
      setAlert('Product deleted.');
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
          placeholder="Search products…"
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
      ) : products.length === 0 ? (
        <Typography color="text.secondary">No products found.</Typography>
      ) : (
        <>
          <Grid container spacing={2}>
            {products.map((p) => (
              <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={p.id}>
                <Card sx={{
                  height: '100%', display: 'flex', flexDirection: 'column',
                  position: 'relative',
                  '& .card-actions': { opacity: 0, transition: 'opacity 0.15s' },
                  '&:hover .card-actions': { opacity: 1 },
                }}>
                  <Box className="card-actions" sx={{ position: 'absolute', top: 4, right: 4, zIndex: 1 }}>
                    <IconButton size="small" onClick={(e) => openMenu(e, p)} aria-label="product actions">
                      <MoreVertIcon fontSize="small" />
                    </IconButton>
                  </Box>
                  {p.photo && (
                    <CardMedia component="img" height="140" image={p.photo} alt={p.name} />
                  )}
                  <CardContent sx={{ flex: 1 }}>
                    <Box display="flex" alignItems="flex-start" justifyContent="space-between" mb={1}>
                      <Typography variant="subtitle1" fontWeight={600}>{p.name}</Typography>
                      {p.is_public && <Chip label="Public" size="small" color="primary" />}
                    </Box>
                    {p.description && (
                      <Typography variant="body2" color="text.secondary" mb={1} noWrap>
                        {p.description}
                      </Typography>
                    )}
                    <MacroBadges
                      calories={p.calories}
                      proteins={p.proteins}
                      fats={p.fats}
                      carbohydrates={p.carbohydrates}
                    />
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
          {totalPages > 1 && (
            <Box display="flex" justifyContent="center" mt={3}>
              <Pagination
                count={totalPages}
                page={page}
                onChange={(_, p) => setPage(p)}
                color="primary"
              />
            </Box>
          )}
        </>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editItem ? 'Edit Product' : 'New Product'}</DialogTitle>
        <DialogContent>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <Stack spacing={2} mt={1}>
            <TextField
              label="Name" name="name" value={form.name}
              onChange={handleFormChange} required
              inputProps={{ maxLength: 255 }}
            />
            <TextField
              label="Description" name="description" value={form.description}
              onChange={handleFormChange} multiline rows={2}
              inputProps={{ maxLength: 1000 }}
            />
            <Grid container spacing={2}>
              {['calories', 'proteins', 'fats', 'carbohydrates'].map((field) => (
                <Grid size={{ xs: 6 }} key={field}>
                  <TextField
                    label={field.charAt(0).toUpperCase() + field.slice(1)}
                    name={field}
                    value={form[field]}
                    onChange={handleFormChange}
                    type="number"
                    inputProps={{ min: 0, max: 99999 }}
                    fullWidth
                  />
                </Grid>
              ))}
            </Grid>
            <Button variant="outlined" component="label" fullWidth>
              {form.photo ? form.photo.name : 'Upload Photo (optional)'}
              <input type="file" hidden accept="image/*" name="photo" onChange={handleFormChange} />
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
        title="Delete Product"
        message={`Delete "${deleteTarget?.name}"? This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}
