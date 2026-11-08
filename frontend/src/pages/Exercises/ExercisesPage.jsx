import { useEffect, useState } from 'react';
import {
  Box, Button, Card, CardContent, CardActions,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, Typography, CircularProgress, Alert,
  Stack, Grid, Chip, IconButton, InputAdornment,
  Menu, MenuItem, ListItemIcon
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter';
import { trainingsApi } from '../../api/trainings';
import { sanitizeFormData } from '../../utils/sanitize';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { useFab } from '../../contexts/FabContext';

const EMPTY = { name: '', description: '', uses_weight: true, uses_reps: true, uses_duration: false };

const CAPABILITY_LABELS = [
  ['uses_weight', 'Weight'],
  ['uses_reps', 'Reps'],
  ['uses_duration', 'Duration'],
];

export default function ExercisesPage() {
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [menu, setMenu] = useState({ anchorEl: null, item: null });

  const openMenu = (e, item) => { e.stopPropagation(); setMenu({ anchorEl: e.currentTarget, item }); };
  const closeMenu = () => setMenu({ anchorEl: null, item: null });
  const [alert, setAlert] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await trainingsApi.listExercises();
      const data = res.data;
      setExercises(Array.isArray(data) ? data : data?.results || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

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
      uses_weight: item.uses_weight ?? false,
      uses_reps: item.uses_reps ?? false,
      uses_duration: item.uses_duration ?? false,
    });
    setFormError('');
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setFormError('');
    if (!form.name.trim()) { setFormError('Name is required.'); return; }

    const safe = sanitizeFormData(form);
    setSaving(true);
    try {
      if (editItem) {
        await trainingsApi.updateExercise(editItem.id, safe);
      } else {
        await trainingsApi.createExercise(safe);
      }
      setDialogOpen(false);
      load();
      setAlert(editItem ? 'Exercise updated.' : 'Exercise created.');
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
      await trainingsApi.deleteExercise(deleteTarget.id);
      setDeleteTarget(null);
      load();
    } catch {
      setAlert('Cannot delete — exercise may be in use by a training.');
      setTimeout(() => setAlert(''), 4000);
    }
  };

  const filtered = exercises.filter((e) =>
    e.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Box>
      {alert && <Alert severity="info" sx={{ mb: 2 }} onClose={() => setAlert('')}>{alert}</Alert>}

      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'center' }}>
        <TextField
          placeholder="Search exercises…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          size="small"
          sx={{ width: 560 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>
            ),
          }}
        />
      </Box>

      {loading ? (
        <Box display="flex" justifyContent="center" pt={6}><CircularProgress /></Box>
      ) : filtered.length === 0 ? (
        <Box textAlign="center" py={6}>
          <FitnessCenterIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
          <Typography color="text.secondary">
            {search ? 'No exercises match your search.' : 'No exercises yet. Create one with the + button.'}
          </Typography>
        </Box>
      ) : (
        <Grid container spacing={2}>
          {filtered.map((ex) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={ex.id}>
              <Card sx={{
                height: '100%', display: 'flex', flexDirection: 'column',
                position: 'relative',
                '& .card-actions': { opacity: 0, transition: 'opacity 0.15s' },
                '&:hover .card-actions': { opacity: 1 },
              }}>
                <Box className="card-actions" sx={{ position: 'absolute', top: 4, right: 4, zIndex: 1 }}>
                  <IconButton size="small" onClick={(e) => openMenu(e, ex)} aria-label="exercise actions">
                    <MoreVertIcon fontSize="small" />
                  </IconButton>
                </Box>
                <CardContent sx={{ flex: 1 }}>
                  <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                    {ex.name}
                  </Typography>
                  {ex.description && (
                    <Typography variant="body2" color="text.secondary" mb={1}>
                      {ex.description}
                    </Typography>
                  )}
                  <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                    {CAPABILITY_LABELS.filter(([field]) => ex[field]).map(([field, label]) => (
                      <Chip key={field} label={label} size="small" variant="outlined" color="primary" />
                    ))}
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{editItem ? 'Edit Exercise' : 'New Exercise'}</DialogTitle>
        <DialogContent>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <Stack spacing={2} mt={1}>
            <TextField
              label="Name"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
              inputProps={{ maxLength: 255 }}
              autoFocus
            />
            <TextField
              label="Description"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              multiline
              rows={2}
              inputProps={{ maxLength: 1000 }}
            />
            <Box>
              <Typography variant="body2" color="text.secondary" mb={1}>Tracks</Typography>
              <Stack direction="row" spacing={1}>
                {CAPABILITY_LABELS.map(([field, label]) => (
                  <Button
                    key={field}
                    size="small"
                    variant={form[field] ? 'contained' : 'outlined'}
                    onClick={() => setForm((p) => ({ ...p, [field]: !p[field] }))}
                  >
                    {label}
                  </Button>
                ))}
              </Stack>
            </Box>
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
        title="Delete Exercise"
        message={`Delete "${deleteTarget?.name}"? This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}
