import { useEffect, useRef, useState } from 'react';
import {
  Box, Button, Card, CardContent, CardActions,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, Typography, CircularProgress, Alert,
  Stack, IconButton, Select, MenuItem, FormControl,
  InputLabel, Chip, Collapse, List, ListItem, ListItemText,
  Divider, Tooltip, Tabs, Tab, Grid
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import BookmarkIcon from '@mui/icons-material/Bookmark';
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import { mealsApi } from '../../api/meals';
import { productsApi } from '../../api/products';
import { dishesApi } from '../../api/dishes';
import { sanitizeFormData } from '../../utils/sanitize';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import MacroBadges from '../../components/common/MacroBadges';
import { useFabContext } from '../../contexts/fab';

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];
const today = () => new Date().toISOString().slice(0, 10);

function MealCard({ meal, onDelete, onAddProduct, onAddDish, onRemoveProduct, onRemoveDish, onUpdateProduct, onUpdateDish, onAnalyzePhoto, onSave }) {
  const [expanded, setExpanded] = useState(true);
  const [addOpen, setAddOpen] = useState(null); // 'product' | 'dish' | null
  const [hovered, setHovered] = useState(false);
  const [editing, setEditing] = useState(null); // { type: 'product'|'dish', id, grams }

  const startEdit = (type, item) => setEditing({ type, id: item.id, grams: String(item.grams), original: item.grams });
  const cancelEdit = () => setEditing(null);
  const commitEdit = () => {
    const g = parseInt(editing.grams, 10);
    if (!g || g < 1) return;
    if (g !== editing.original) {
      if (editing.type === 'product') onUpdateProduct(meal, editing.id, g);
      else onUpdateDish(meal, editing.id, g);
    }
    setEditing(null);
  };
  const onEditKeyDown = (e) => {
    if (e.key === 'Enter') commitEdit();
    if (e.key === 'Escape') cancelEdit();
  };

  const totalCalories = (meal.total_calories || 0) + (meal.ai_calories || 0);

  return (
    <Card sx={{ mb: 2 }} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <CardContent>
        <Box
          display="flex" alignItems="center" justifyContent="space-between"
          onClick={() => setExpanded(!expanded)}
          sx={{ cursor: 'pointer', userSelect: 'none' }}
        >
          <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
            <Chip label={meal.meal_type} color="primary" size="small" sx={{ textTransform: 'capitalize' }} />
            <Chip label={`${Math.round(totalCalories)} kcal`} size="small" variant="outlined" />
            {(meal.total_proteins > 0 || meal.total_fats > 0 || meal.total_carbohydrates > 0) && (
              <MacroBadges
                proteins={meal.total_proteins}
                fats={meal.total_fats}
                carbohydrates={meal.total_carbohydrates}
              />
            )}
          </Box>
          <Box onClick={(e) => e.stopPropagation()} display="flex" alignItems="center">
            <Box sx={{ display: 'flex', opacity: hovered ? 1 : 0, transition: 'opacity 0.15s' }}>
              <Tooltip title="Save as template">
                <IconButton size="small" onClick={() => onSave(meal)} aria-label="save meal template">
                  <BookmarkBorderIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Analyze photo (AI)">
                <IconButton size="small" onClick={() => onAnalyzePhoto(meal)} aria-label="analyze photo">
                  <PhotoCameraIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <IconButton size="small" color="error" onClick={() => onDelete(meal)} aria-label="delete meal">
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Box>
            <IconButton size="small" onClick={() => setExpanded(!expanded)} aria-label="expand meal">
              {expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            </IconButton>
          </Box>
        </Box>

        <Collapse in={expanded}>
          <Box mt={2}>
            {meal.products?.length === 0 && meal.dishes?.length === 0 && !meal.ai_calories && (
              <Typography variant="body2" color="text.secondary">No items yet.</Typography>
            )}

            {meal.products?.length > 0 && (
              <Box mb={1}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>PRODUCTS</Typography>
                <List dense disablePadding>
                  {meal.products.map((p) => {
                    const isEditing = editing?.type === 'product' && editing.id === p.id;
                    return (
                      <ListItem
                        key={p.id}
                        disableGutters
                        sx={{
                          '& .item-actions': { opacity: 0, transition: 'opacity 0.15s' },
                          '&:hover .item-actions': { opacity: 1 },
                        }}
                      >
                        <ListItemText primary={p.name} secondary={
                          isEditing ? (
                            <TextField
                              value={editing.grams}
                              onChange={(e) => setEditing((prev) => ({ ...prev, grams: e.target.value }))}
                              onKeyDown={onEditKeyDown}
                              onBlur={commitEdit}
                              size="small"
                              type="number"
                              inputProps={{ min: 1, max: 9999, style: { width: 64, padding: '2px 6px' } }}
                              autoFocus
                              onClick={(e) => e.stopPropagation()}
                              sx={{ mt: 0.25 }}
                            />
                          ) : (
                            <span>
                              <span
                                onDoubleClick={() => startEdit('product', p)}
                                style={{ cursor: 'text', borderBottom: '1px dashed currentColor' }}
                              >{p.grams}g</span>
                              {` · ${Math.round(p.calories ?? 0)} kcal / ${Math.round(p.proteins ?? 0)} / ${Math.round(p.fats ?? 0)} / ${Math.round(p.carbohydrates ?? 0)}`}
                            </span>
                          )
                        } />
                        {isEditing ? (
                          <Box display="flex">
                            <IconButton size="small" color="success" onClick={commitEdit} aria-label="save grams">
                              <CheckIcon fontSize="small" />
                            </IconButton>
                            <IconButton size="small" onClick={cancelEdit} aria-label="cancel edit">
                              <CloseIcon fontSize="small" />
                            </IconButton>
                          </Box>
                        ) : (
                          <Box className="item-actions" display="flex">
                            <IconButton size="small" onClick={() => startEdit('product', p)} aria-label="edit grams">
                              <EditIcon fontSize="small" />
                            </IconButton>
                            <IconButton size="small" color="error" onClick={() => onRemoveProduct(meal, p)} aria-label="remove product">
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Box>
                        )}
                      </ListItem>
                    );
                  })}
                </List>
              </Box>
            )}

            {meal.dishes?.length > 0 && (
              <Box mb={1}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>DISHES</Typography>
                <List dense disablePadding>
                  {meal.dishes.map((d) => {
                    const isEditing = editing?.type === 'dish' && editing.id === d.id;
                    return (
                      <ListItem
                        key={d.id}
                        disableGutters
                        sx={{
                          '& .item-actions': { opacity: 0, transition: 'opacity 0.15s' },
                          '&:hover .item-actions': { opacity: 1 },
                        }}
                      >
                        <ListItemText primary={d.name} secondary={
                          isEditing ? (
                            <TextField
                              value={editing.grams}
                              onChange={(e) => setEditing((prev) => ({ ...prev, grams: e.target.value }))}
                              onKeyDown={onEditKeyDown}
                              onBlur={commitEdit}
                              size="small"
                              type="number"
                              inputProps={{ min: 1, max: 9999, style: { width: 64, padding: '2px 6px' } }}
                              autoFocus
                              onClick={(e) => e.stopPropagation()}
                              sx={{ mt: 0.25 }}
                            />
                          ) : (
                            <span>
                              <span
                                onDoubleClick={() => startEdit('dish', d)}
                                style={{ cursor: 'text', borderBottom: '1px dashed currentColor' }}
                              >{d.grams}g</span>
                              {` · ${Math.round(d.calories ?? 0)} kcal / ${Math.round(d.proteins ?? 0)} / ${Math.round(d.fats ?? 0)} / ${Math.round(d.carbohydrates ?? 0)}`}
                            </span>
                          )
                        } />
                        {isEditing ? (
                          <Box display="flex">
                            <IconButton size="small" color="success" onClick={commitEdit} aria-label="save grams">
                              <CheckIcon fontSize="small" />
                            </IconButton>
                            <IconButton size="small" onClick={cancelEdit} aria-label="cancel edit">
                              <CloseIcon fontSize="small" />
                            </IconButton>
                          </Box>
                        ) : (
                          <Box className="item-actions" display="flex">
                            <IconButton size="small" onClick={() => startEdit('dish', d)} aria-label="edit grams">
                              <EditIcon fontSize="small" />
                            </IconButton>
                            <IconButton size="small" color="error" onClick={() => onRemoveDish(meal, d)} aria-label="remove dish">
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Box>
                        )}
                      </ListItem>
                    );
                  })}
                </List>
              </Box>
            )}

            {meal.ai_calories != null && meal.ai_calories > 0 && (
              <Box mt={1} p={1.5} bgcolor="secondary.50" borderRadius={1} border="1px dashed" borderColor="secondary.light">
                <Box display="flex" alignItems="center" gap={1} mb={0.5}>
                  <AutoAwesomeIcon fontSize="small" color="secondary" />
                  <Typography variant="body2" fontWeight={600}>AI Analysis</Typography>
                </Box>
                <MacroBadges
                  calories={meal.ai_calories}
                  proteins={meal.ai_proteins}
                  fats={meal.ai_fats}
                  carbohydrates={meal.ai_carbohydrates}
                />
                {meal.ai_explanation && (
                  <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                    {meal.ai_explanation}
                  </Typography>
                )}
              </Box>
            )}

            <Divider sx={{ my: 1 }} />
            <Stack direction="row" spacing={1}>
              <Button size="small" startIcon={<AddIcon />} onClick={() => setAddOpen('product')}>
                Add Product
              </Button>
              <Button size="small" startIcon={<AddIcon />} onClick={() => setAddOpen('dish')}>
                Add Dish
              </Button>
            </Stack>
          </Box>
        </Collapse>
      </CardContent>

      <AddItemDialog
        open={Boolean(addOpen)}
        type={addOpen}
        onClose={() => setAddOpen(null)}
        onAdd={(item, grams) => {
          if (addOpen === 'product') onAddProduct(meal, item, grams);
          else onAddDish(meal, item, grams);
          setAddOpen(null);
        }}
      />
    </Card>
  );
}

function AddItemDialog({ open, type, onClose, onAdd }) {
  const [inputValue, setInputValue] = useState('');
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(null);
  const [grams, setGrams] = useState('100');
  // Which search ("type:query") the last finished request was for
  const [finishedSearch, setFinishedSearch] = useState('');
  const reqRef = useRef(0);

  // Debounce inputValue → search
  useEffect(() => {
    const t = setTimeout(() => setSearch(inputValue), 400);
    return () => clearTimeout(t);
  }, [inputValue]);

  // Fire search when debounced query changes
  useEffect(() => {
    if (!open) return;
    if (!search.trim()) return;
    const id = ++reqRef.current;
    const fn = type === 'product' ? productsApi.list : dishesApi.list;
    fn({ search })
      .then((res) => {
        if (id !== reqRef.current) return;
        const data = res.data;
        setResults(data.results || (Array.isArray(data) ? data : []));
      })
      .catch(() => {})
      .finally(() => { if (id === reqRef.current) setFinishedSearch(`${type}:${search}`); });
  }, [search, open, type]);

  // Loading = a search is running whose answer hasn't arrived yet.
  const loading = open && search.trim() !== '' && finishedSearch !== `${type}:${search}`;

  // An empty search shows no results (derived here instead of resetting state in the effect).
  const visibleResults = search.trim() ? results : [];

  const reset = () => { setInputValue(''); setSearch(''); setResults([]); setSelected(null); setGrams('100'); };

  return (
    <Dialog open={open} onClose={() => { reset(); onClose(); }} maxWidth="xs" fullWidth>
      <DialogTitle>Add {type === 'product' ? 'Product' : 'Dish'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} mt={1}>
          <TextField
            label="Search"
            value={inputValue}
            onChange={(e) => { setInputValue(e.target.value); setSelected(null); }}
            size="small"
            fullWidth
            autoFocus
            inputProps={{ maxLength: 100 }}
            InputProps={{ endAdornment: loading ? <CircularProgress size={16} /> : null }}
          />
          <List dense sx={{ maxHeight: 200, overflow: 'auto', border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
            {visibleResults.map((r) => (
              <ListItem
                key={r.id}
                button
                selected={selected?.id === r.id}
                onClick={() => setSelected(r)}
              >
                <ListItemText
                  primary={r.name}
                  secondary={`${r.calories ?? '?'} kcal/100g`}
                />
              </ListItem>
            ))}
            {visibleResults.length === 0 && (
              <ListItem>
                <ListItemText secondary={inputValue.trim() && !loading ? 'No results found.' : 'Type to search…'} />
              </ListItem>
            )}
          </List>
          {selected && (
            <TextField
              label="Grams"
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
              type="number"
              inputProps={{ min: 1, max: 9999 }}
              size="small"
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => { reset(); onClose(); }}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!selected || !grams}
          onClick={() => { onAdd(selected, Number(grams)); reset(); }}
        >
          Add
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function PhotoAnalyzeDialog({ meal, open, onClose, onDone }) {
  const [photo, setPhoto] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleAnalyze = async () => {
    if (!photo) return;
    setAnalyzing(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('photo', photo);
      const res = await mealsApi.analyzePhoto(meal.id, fd);
      setResult(res.data);
    } catch {
      setError('AI analysis failed. Try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleApply = async () => {
    if (!result) return;
    const safe = sanitizeFormData(result);
    await mealsApi.updateAiNutrition(meal.id, safe);
    onDone();
    setPhoto(null); setResult(null); setError('');
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>AI Photo Analysis</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Stack spacing={2} mt={1}>
          <Button variant="outlined" component="label" fullWidth>
            {photo ? photo.name : 'Choose Meal Photo'}
            <input type="file" hidden accept="image/*" onChange={(e) => setPhoto(e.target.files[0] || null)} />
          </Button>
          {result && (
            <Box p={2} bgcolor="success.50" borderRadius={1} border="1px solid" borderColor="success.light">
              <Typography variant="body2" fontWeight={600} mb={1}>AI detected:</Typography>
              <MacroBadges
                calories={result.calories}
                proteins={result.proteins}
                fats={result.fats}
                carbohydrates={result.carbohydrates}
              />
              {result.explanation && (
                <Typography variant="caption" display="block" mt={1}>{result.explanation}</Typography>
              )}
            </Box>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        {!result ? (
          <Button variant="contained" onClick={handleAnalyze} disabled={!photo || analyzing} startIcon={<AutoAwesomeIcon />}>
            {analyzing ? 'Analyzing…' : 'Analyze'}
          </Button>
        ) : (
          <Button variant="contained" color="success" onClick={handleApply}>
            Apply Results
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default function MealsPage() {
  const { registerFab } = useFabContext();
  const [tab, setTab] = useState(0);

  // Daily meals
  const [meals, setMeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState(today());
  const [filterMealType, setFilterMealType] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newMealType, setNewMealType] = useState('breakfast');
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [photoMeal, setPhotoMeal] = useState(null);
  const [saveDialog, setSaveDialog] = useState(null);
  const [saveName, setSaveName] = useState('');
  const [alert, setAlert] = useState('');

  // Saved templates
  const [savedMeals, setSavedMeals] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [loadDialog, setLoadDialog] = useState(null);
  const [loadDate, setLoadDate] = useState(today());
  const [loadMealType, setLoadMealType] = useState('breakfast');
  const [deleteSavedTarget, setDeleteSavedTarget] = useState(null);

  useEffect(() => {
    registerFab(tab === 0 ? () => setCreateOpen(true) : null);
    return () => registerFab(null);
  }, [tab]);

  const load = async (d = date, mt = filterMealType) => {
    setLoading(true);
    try {
      const params = { date_from: d, date_to: d };
      if (mt) params.meal_type = mt;
      const res = await mealsApi.list(params);
      const data = res.data;
      setMeals(Array.isArray(data) ? data : data?.results || []);
    } finally {
      setLoading(false);
    }
  };

  const loadSaved = async () => {
    setSavedLoading(true);
    try {
      const res = await mealsApi.listSaved();
      const data = res.data;
      setSavedMeals(Array.isArray(data) ? data : data?.results || []);
    } finally {
      setSavedLoading(false);
    }
  };

  useEffect(() => { load(date, filterMealType); }, [date, filterMealType]);
  useEffect(() => { if (tab === 1) loadSaved(); }, [tab]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const safe = sanitizeFormData({ date: `${date}T12:00:00Z`, meal_type: newMealType });
      await mealsApi.create(safe);
      setCreateOpen(false);
      load();
    } catch {
      setAlert('Failed to create meal.');
      setTimeout(() => setAlert(''), 3000);
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    try {
      await mealsApi.delete(deleteTarget.id);
      setDeleteTarget(null);
      load();
    } catch {
      setAlert('Failed to delete meal.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const handleAddProduct = async (meal, product, grams) => {
    try {
      await mealsApi.addProduct(meal.id, { product_id: product.id, grams });
      load();
    } catch {
      setAlert('Failed to add product.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const handleAddDish = async (meal, dish, grams) => {
    try {
      await mealsApi.addDish(meal.id, { dish_id: dish.id, grams });
      load();
    } catch {
      setAlert('Failed to add dish.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const handleRemoveProduct = async (meal, product) => {
    try {
      await mealsApi.removeProduct(meal.id, product.id);
      load();
    } catch {
      setAlert('Failed to remove product.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const handleRemoveDish = async (meal, dish) => {
    try {
      await mealsApi.removeDish(meal.id, dish.id);
      load();
    } catch {
      setAlert('Failed to remove dish.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const handleUpdateProduct = async (meal, productId, grams) => {
    try {
      await mealsApi.updateProduct(meal.id, productId, { grams });
      load();
    } catch {
      setAlert('Failed to update product.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const handleUpdateDish = async (meal, dishId, grams) => {
    try {
      await mealsApi.updateDish(meal.id, dishId, { grams });
      load();
    } catch {
      setAlert('Failed to update dish.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const handleSaveMeal = async () => {
    if (!saveName.trim()) return;
    const safe = sanitizeFormData({ meal_id: saveDialog.id, name: saveName });
    try {
      await mealsApi.saveMeal(safe);
      setSaveDialog(null);
      setSaveName('');
      setAlert('Meal saved as template.');
      setTimeout(() => setAlert(''), 3000);
    } catch {
      setAlert('Failed to save template.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const handleLoadSaved = async () => {
    try {
      const safe = sanitizeFormData({ date: `${loadDate}T12:00:00Z`, meal_type: loadMealType });
      await mealsApi.loadSaved(loadDialog.id, safe);
      setLoadDialog(null);
      setTab(0);
      setDate(loadDate);
      load(loadDate);
      setAlert('Template loaded as new meal.');
      setTimeout(() => setAlert(''), 3000);
    } catch {
      setAlert('Failed to load template.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const handleDeleteSaved = async () => {
    try {
      await mealsApi.deleteSaved(deleteSavedTarget.id);
      setDeleteSavedTarget(null);
      loadSaved();
      setAlert('Template deleted.');
      setTimeout(() => setAlert(''), 3000);
    } catch {
      setAlert('Failed to delete template.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const totalToday = meals.reduce((sum, m) => sum + (m.total_calories || 0) + (m.ai_calories || 0), 0);

  return (
    <Box>
      {alert && <Alert severity="info" sx={{ mb: 2 }} onClose={() => setAlert('')}>{alert}</Alert>}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Daily Meals" />
        <Tab label="Saved Templates" />
      </Tabs>

      {/* ── Daily Meals ── */}
      {tab === 0 && (
        <>
          <Box mb={2} p={2} bgcolor="primary.50" borderRadius={2} border="1px solid" borderColor="primary.light">
            <Box display="flex" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2}>
              <Box display="flex" alignItems="center" gap={2} flexWrap="wrap">
                <Typography variant="body1">
                  Total: <strong>{Math.round(totalToday)} kcal</strong> across {meals.length} meal(s)
                </Typography>
                <MacroBadges
                  proteins={meals.reduce((s, m) => s + (m.total_proteins || 0), 0)}
                  fats={meals.reduce((s, m) => s + (m.total_fats || 0), 0)}
                  carbohydrates={meals.reduce((s, m) => s + (m.total_carbohydrates || 0), 0)}
                />
              </Box>
              <Box display="flex" gap={1} alignItems="center">
                <FormControl size="small" sx={{ minWidth: 130 }}>
                  <InputLabel>Meal Type</InputLabel>
                  <Select value={filterMealType} label="Meal Type" onChange={(e) => setFilterMealType(e.target.value)}>
                    <MenuItem value="">All</MenuItem>
                    {MEAL_TYPES.map((t) => <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
                <TextField
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  size="small"
                  inputProps={{ max: '2099-12-31', min: '2000-01-01' }}
                />
              </Box>
            </Box>
          </Box>

          {loading ? (
            <Box display="flex" justifyContent="center" pt={6}><CircularProgress /></Box>
          ) : meals.length === 0 ? (
            <Box textAlign="center" py={6}>
              <Typography color="text.secondary">No meals logged for {date}.</Typography>
              <Button variant="outlined" sx={{ mt: 2 }} onClick={() => setCreateOpen(true)} startIcon={<AddIcon />}>
                Add your first meal
              </Button>
            </Box>
          ) : (
            meals.map((meal) => (
              <MealCard
                key={meal.id}
                meal={meal}
                onDelete={setDeleteTarget}
                onAddProduct={handleAddProduct}
                onAddDish={handleAddDish}
                onRemoveProduct={handleRemoveProduct}
                onRemoveDish={handleRemoveDish}
                onUpdateProduct={handleUpdateProduct}
                onUpdateDish={handleUpdateDish}
                onAnalyzePhoto={setPhotoMeal}
                onSave={(m) => { setSaveDialog(m); setSaveName(''); }}
              />
            ))
          )}
        </>
      )}

      {/* ── Saved Templates ── */}
      {tab === 1 && (
        savedLoading ? (
          <Box display="flex" justifyContent="center" pt={6}><CircularProgress /></Box>
        ) : savedMeals.length === 0 ? (
          <Box textAlign="center" py={6}>
            <BookmarkBorderIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
            <Typography color="text.secondary">No saved meal templates yet.</Typography>
            <Typography variant="caption" color="text.secondary" display="block">
              Use the bookmark icon on any meal card to save it as a template.
            </Typography>
          </Box>
        ) : (
          <Grid container spacing={2}>
            {savedMeals.map((sm) => (
              <Grid size={{ xs: 12, sm: 6, md: 4 }} key={sm.id}>
                <Card sx={{
                  position: 'relative',
                  '& .card-actions': { opacity: 0, transition: 'opacity 0.15s' },
                  '&:hover .card-actions': { opacity: 1 },
                }}>
                  <Box className="card-actions" sx={{ position: 'absolute', top: 4, right: 4, zIndex: 1 }}>
                    <IconButton size="small" color="error" onClick={() => setDeleteSavedTarget(sm)} aria-label="delete template">
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Box>
                  <CardContent>
                    <Typography variant="subtitle1" fontWeight={600} mb={1}>{sm.name}</Typography>
                    {sm.products?.length > 0 && (
                      <Box mb={0.5}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>PRODUCTS</Typography>
                        {sm.products.map((p) => (
                          <Typography key={p.product_id ?? p.name} variant="body2" color="text.secondary">
                            {p.name} — {p.grams}g
                          </Typography>
                        ))}
                      </Box>
                    )}
                    {sm.dishes?.length > 0 && (
                      <Box mb={0.5}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>DISHES</Typography>
                        {sm.dishes.map((d) => (
                          <Typography key={d.dish_id ?? d.name} variant="body2" color="text.secondary">
                            {d.name} — {d.grams}g
                          </Typography>
                        ))}
                      </Box>
                    )}
                    <Button
                      size="small"
                      variant="outlined"
                      fullWidth
                      sx={{ mt: 1.5 }}
                      startIcon={<BookmarkIcon />}
                      onClick={() => { setLoadDialog(sm); setLoadDate(today()); setLoadMealType('breakfast'); }}
                    >
                      Load as Meal
                    </Button>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )
      )}

      {/* Create meal dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>New Meal</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <FormControl fullWidth>
              <InputLabel>Meal Type</InputLabel>
              <Select value={newMealType} label="Meal Type" onChange={(e) => setNewMealType(e.target.value)}>
                {MEAL_TYPES.map((t) => (
                  <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate} disabled={creating}>
            {creating ? 'Creating…' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Save as template dialog */}
      <Dialog open={Boolean(saveDialog)} onClose={() => setSaveDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Save as Template</DialogTitle>
        <DialogContent>
          <TextField
            label="Template Name"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            fullWidth
            autoFocus
            sx={{ mt: 1 }}
            inputProps={{ maxLength: 100 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSaveDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveMeal} startIcon={<BookmarkIcon />}>Save</Button>
        </DialogActions>
      </Dialog>

      {/* Load saved meal dialog */}
      <Dialog open={Boolean(loadDialog)} onClose={() => setLoadDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Load "{loadDialog?.name}"</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <FormControl fullWidth>
              <InputLabel>Meal Type</InputLabel>
              <Select value={loadMealType} label="Meal Type" onChange={(e) => setLoadMealType(e.target.value)}>
                {MEAL_TYPES.map((t) => (
                  <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              type="date" label="Date" value={loadDate}
              onChange={(e) => setLoadDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
              inputProps={{ max: '2099-12-31', min: '2000-01-01' }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLoadDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleLoadSaved}>Load</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Meal"
        message={`Delete this ${deleteTarget?.meal_type} meal? This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteSavedTarget)}
        title="Delete Template"
        message={`Delete template "${deleteSavedTarget?.name}"? This cannot be undone.`}
        onConfirm={handleDeleteSaved}
        onCancel={() => setDeleteSavedTarget(null)}
      />

      {photoMeal && (
        <PhotoAnalyzeDialog
          meal={photoMeal}
          open={Boolean(photoMeal)}
          onClose={() => setPhotoMeal(null)}
          onDone={() => load()}
        />
      )}
    </Box>
  );
}
