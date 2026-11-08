import { useEffect, useState } from 'react';
import {
  Box, Button, Card, CardContent, CardActions,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, Typography, CircularProgress, Alert,
  Stack, Grid, Chip, IconButton, LinearProgress,
  Select, MenuItem, FormControl, InputLabel, Menu, ListItemIcon
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import { goalsApi } from '../../api/goals';
import { sanitizeFormData } from '../../utils/sanitize';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { useFab } from '../../contexts/FabContext';

const GOAL_TYPES = ['weight', 'steps', 'water', 'carbohydrates', 'protein', 'fats', 'calories'];

const GOAL_TYPE_UNITS = {
  weight: 'kg', steps: 'steps', water: 'ml',
  carbohydrates: 'g', protein: 'g', fats: 'g', calories: 'kcal',
};

const EMPTY = {
  name: '', goal_type: 'weight', target_value: '',
  start_date: new Date().toISOString().slice(0, 10),
  end_date: '',
};

function GoalCard({ goal, currentValue, onEdit, onDelete }) {
  const [anchorEl, setAnchorEl] = useState(null);
  const current = currentValue ?? 0;
  const target = goal.target_value || 1;
  const pct = Math.min(100, Math.round((current / target) * 100));
  const unit = GOAL_TYPE_UNITS[goal.goal_type] || '';
  const isComplete = pct >= 100;

  return (
    <Card sx={{
      position: 'relative',
      '& .card-actions': { opacity: 0, transition: 'opacity 0.15s' },
      '&:hover .card-actions': { opacity: 1 },
    }}>
      <Box className="card-actions" sx={{ position: 'absolute', top: 4, right: 4, zIndex: 1 }}>
        <IconButton size="small" onClick={(e) => setAnchorEl(e.currentTarget)} aria-label="goal actions">
          <MoreVertIcon fontSize="small" />
        </IconButton>
      </Box>
      <CardContent>
        <Box display="flex" alignItems="flex-start" justifyContent="space-between" mb={1}>
          <Box flex={1}>
            <Typography variant="subtitle1" fontWeight={600}>{goal.name}</Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Chip
                label={goal.goal_type}
                size="small"
                color={isComplete ? 'success' : 'primary'}
                variant="outlined"
                sx={{ textTransform: 'capitalize' }}
              />
              {goal.end_date && (
                <Chip label={`Until ${goal.end_date}`} size="small" variant="outlined" />
              )}
              {isComplete && (
                <Chip icon={<EmojiEventsIcon />} label="Achieved!" size="small" color="success" />
              )}
            </Stack>
          </Box>
        </Box>

        <Box mb={1}>
          <Box display="flex" justifyContent="space-between" mb={0.5}>
            <Typography variant="body2" color="text.secondary">
              {current} / {target} {unit}
            </Typography>
            <Typography variant="body2" fontWeight={600}>{pct}%</Typography>
          </Box>
          <LinearProgress
            variant="determinate"
            value={pct}
            color={isComplete ? 'success' : 'primary'}
            sx={{ height: 8, borderRadius: 4 }}
          />
        </Box>

        <Typography variant="caption" color="text.secondary">
          Started: {goal.start_date}
        </Typography>
      </CardContent>
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
        <MenuItem onClick={() => { setAnchorEl(null); onEdit(goal); }}>
          <ListItemIcon><EditIcon fontSize="small" /></ListItemIcon>
          Edit
        </MenuItem>
        <MenuItem onClick={() => { setAnchorEl(null); onDelete(goal); }} sx={{ color: 'error.main' }}>
          <ListItemIcon><DeleteIcon fontSize="small" color="error" /></ListItemIcon>
          Delete
        </MenuItem>
      </Menu>
    </Card>
  );
}

export default function GoalsPage() {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('');
  const [filterActive, setFilterActive] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [alert, setAlert] = useState('');

  const [statsMap, setStatsMap] = useState({});

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterType) params.goal_type = filterType;
      if (filterActive !== '') params.is_active = filterActive;
      const [goalsRes, statsRes] = await Promise.allSettled([
        goalsApi.list(params),
        goalsApi.statistics(),
      ]);
      if (goalsRes.status === 'fulfilled') {
        const data = goalsRes.value.data;
        setGoals(Array.isArray(data) ? data : data?.results || []);
      }
      if (statsRes.status === 'fulfilled') {
        const map = {};
        for (const s of (statsRes.value.data.statistics || [])) {
          map[s.goal_id] = s.actual_value;
        }
        setStatsMap(map);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filterType, filterActive]);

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
      goal_type: item.goal_type || 'weight',
      target_value: item.target_value ?? '',
      start_date: item.start_date || new Date().toISOString().slice(0, 10),
      end_date: item.end_date || '',
    });
    setFormError('');
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setFormError('');
    if (!form.name.trim()) { setFormError('Name is required.'); return; }
    if (form.target_value === '' || isNaN(Number(form.target_value))) {
      setFormError('Target value must be a number.');
      return;
    }

    const safe = sanitizeFormData({
      name: form.name,
      goal_type: form.goal_type,
      target_value: Number(form.target_value),
      start_date: form.start_date,
      end_date: form.end_date || undefined,
    });

    setSaving(true);
    try {
      if (editItem) {
        await goalsApi.update(editItem.id, safe);
      } else {
        await goalsApi.create(safe);
      }
      setDialogOpen(false);
      load();
      setAlert(editItem ? 'Goal updated.' : 'Goal created.');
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
      await goalsApi.delete(deleteTarget.id);
      setDeleteTarget(null);
      load();
      setAlert('Goal deleted.');
      setTimeout(() => setAlert(''), 3000);
    } catch {
      setAlert('Failed to delete.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={2}>Goals</Typography>

      {alert && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setAlert('')}>{alert}</Alert>}

      <Box display="flex" gap={2} mb={3} flexWrap="wrap">
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>Goal Type</InputLabel>
          <Select value={filterType} label="Goal Type" onChange={(e) => setFilterType(e.target.value)}>
            <MenuItem value="">All Types</MenuItem>
            {GOAL_TYPES.map((t) => <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Status</InputLabel>
          <Select value={filterActive} label="Status" onChange={(e) => setFilterActive(e.target.value)}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="true">Active</MenuItem>
            <MenuItem value="false">Completed</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {loading ? (
        <Box display="flex" justifyContent="center" pt={6}><CircularProgress /></Box>
      ) : goals.length === 0 ? (
        <Box textAlign="center" py={6}>
          <EmojiEventsIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
          <Typography color="text.secondary">No goals found.</Typography>
          <Button variant="outlined" sx={{ mt: 2 }} onClick={openCreate} startIcon={<AddIcon />}>
            Create your first goal
          </Button>
        </Box>
      ) : (
        <Grid container spacing={2}>
          {goals.map((g) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={g.id}>
              <GoalCard goal={g} currentValue={statsMap[g.id]} onEdit={openEdit} onDelete={setDeleteTarget} />
            </Grid>
          ))}
        </Grid>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{editItem ? 'Edit Goal' : 'New Goal'}</DialogTitle>
        <DialogContent>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <Stack spacing={2} mt={1}>
            <TextField
              label="Goal Name" value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required inputProps={{ maxLength: 255 }}
            />
            <FormControl fullWidth>
              <InputLabel>Goal Type</InputLabel>
              <Select value={form.goal_type} label="Goal Type" onChange={(e) => setForm((p) => ({ ...p, goal_type: e.target.value }))}>
                {GOAL_TYPES.map((t) => (
                  <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>
                    {t} ({GOAL_TYPE_UNITS[t]})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label={`Target Value (${GOAL_TYPE_UNITS[form.goal_type]})`}
              value={form.target_value}
              onChange={(e) => setForm((p) => ({ ...p, target_value: e.target.value }))}
              type="number" required
              inputProps={{ min: 0, step: 'any' }}
            />
            <TextField
              label="Start Date" type="date" value={form.start_date}
              onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="End Date (optional)" type="date" value={form.end_date}
              onChange={(e) => setForm((p) => ({ ...p, end_date: e.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Goal"
        message={`Delete "${deleteTarget?.name}"? This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}
