import { useEffect, useState } from 'react';
import {
  Box, Button, Card, CardContent, CardActions,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, Typography, CircularProgress, Alert,
  Stack, Grid, Chip, IconButton, Select, MenuItem,
  FormControl, InputLabel, List, ListItem, ListItemText,
  Collapse, Divider, Tooltip,
  Autocomplete, Menu, ListItemIcon, Tabs, Tab,
  FormControlLabel, Switch, ToggleButtonGroup, ToggleButton
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter';
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { trainingsApi } from '../../api/trainings';
import { sanitizeFormData } from '../../utils/sanitize';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { useFabContext } from '../../contexts/FabContext';

const TRAINING_TYPES = ['power', 'swimming', 'walking', 'running', 'cycling', 'yoga', 'other'];

const TYPE_COLORS = {
  power: 'error', swimming: 'info', walking: 'success',
  running: 'warning', cycling: 'secondary', yoga: 'primary', other: 'default',
};

const EMPTY_TRAINING = {
  training_type: 'power',
  started_at: new Date().toISOString().slice(0, 16),
  duration_minutes: '',
};

function ApproachRow({ approach, exerciseDef, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [vals, setVals] = useState({
    weight: approach.weight ?? '',
    reps: approach.reps ?? '',
    duration_seconds: approach.duration_seconds ?? '',
    is_complete: approach.is_complete || false,
  });

  const handleSave = async () => {
    const payload = {};
    if (exerciseDef?.uses_weight) payload.weight = vals.weight !== '' ? Number(vals.weight) : null;
    if (exerciseDef?.uses_reps) payload.reps = vals.reps !== '' ? Number(vals.reps) : null;
    if (exerciseDef?.uses_duration) payload.duration_seconds = vals.duration_seconds !== '' ? Number(vals.duration_seconds) : null;
    payload.is_complete = vals.is_complete;
    await onUpdate(approach.id, payload);
    setEditing(false);
  };

  const handleToggleComplete = async (e) => {
    e.stopPropagation();
    await onUpdate(approach.id, { is_complete: !approach.is_complete });
  };

  const label = [
    exerciseDef?.uses_weight && approach.weight != null ? `${approach.weight}kg` : null,
    exerciseDef?.uses_reps && approach.reps != null ? `${approach.reps} reps` : null,
    exerciseDef?.uses_duration && approach.duration_seconds != null ? `${approach.duration_seconds}s` : null,
  ].filter(Boolean).join(' · ') || 'Set';

  return (
    <ListItem
      disableGutters
      dense
      sx={{
        '& .row-actions': { opacity: 0, transition: 'opacity 0.15s' },
        '&:hover .row-actions': { opacity: 1 },
      }}
    >
      {editing ? (
        <Box display="flex" gap={1} alignItems="center" flex={1} flexWrap="wrap">
          {exerciseDef?.uses_weight && (
            <TextField size="small" label="kg" value={vals.weight} onChange={(e) => setVals((p) => ({ ...p, weight: e.target.value }))} type="number" sx={{ width: 80 }} inputProps={{ min: 0, step: 0.5 }} />
          )}
          {exerciseDef?.uses_reps && (
            <TextField size="small" label="Reps" value={vals.reps} onChange={(e) => setVals((p) => ({ ...p, reps: e.target.value }))} type="number" sx={{ width: 80 }} inputProps={{ min: 0 }} />
          )}
          {exerciseDef?.uses_duration && (
            <TextField size="small" label="Seconds" value={vals.duration_seconds} onChange={(e) => setVals((p) => ({ ...p, duration_seconds: e.target.value }))} type="number" sx={{ width: 80 }} inputProps={{ min: 0 }} />
          )}
          <Button size="small" variant="contained" onClick={handleSave}>Save</Button>
          <Button size="small" onClick={() => setEditing(false)}>Cancel</Button>
        </Box>
      ) : (
        <>
          <Tooltip title={approach.is_complete ? 'Mark incomplete' : 'Mark complete'}>
            <IconButton size="small" onClick={handleToggleComplete} sx={{ mr: 0.5 }}>
              <CheckCircleIcon fontSize="small" color={approach.is_complete ? 'success' : 'disabled'} />
            </IconButton>
          </Tooltip>
          <ListItemText
            onClick={handleToggleComplete}
            sx={{ cursor: 'pointer' }}
            primary={
              <Typography
                variant="body2"
                sx={{ textDecoration: approach.is_complete ? 'line-through' : 'none', color: approach.is_complete ? 'text.secondary' : 'text.primary' }}
              >
                {label}
              </Typography>
            }
          />
          <Box className="row-actions" display="flex">
            <IconButton size="small" onClick={() => setEditing(true)} aria-label="edit set"><EditIcon fontSize="small" /></IconButton>
            <IconButton size="small" color="error" onClick={() => onDelete(approach.id)} aria-label="delete set"><DeleteIcon fontSize="small" /></IconButton>
          </Box>
        </>
      )}
    </ListItem>
  );
}

function TrainingExerciseSection({ te, allExercises, trainingId, onDelete, onRefresh }) {
  const exerciseDef = allExercises.find((e) => e.id === (te.exercise_id || te.exercise?.id || te.exercise));
  const [newApproach, setNewApproach] = useState({ weight: '', reps: '', duration_seconds: '' });
  const [addingApproach, setAddingApproach] = useState(false);

  const handleAddApproach = async () => {
    const payload = {};
    if (exerciseDef?.uses_weight && newApproach.weight !== '') payload.weight = Number(newApproach.weight);
    if (exerciseDef?.uses_reps && newApproach.reps !== '') payload.reps = Number(newApproach.reps);
    if (exerciseDef?.uses_duration && newApproach.duration_seconds !== '') payload.duration_seconds = Number(newApproach.duration_seconds);
    await trainingsApi.addApproach(trainingId, te.id, payload);
    setNewApproach({ weight: '', reps: '', duration_seconds: '' });
    onRefresh();
  };

  const handleUpdateApproach = async (approachId, data) => {
    await trainingsApi.updateApproach(approachId, data);
    onRefresh();
  };

  const handleDeleteApproach = async (approachId) => {
    await trainingsApi.deleteApproach(approachId);
    onRefresh();
  };

  const name = te.exercise_name_snapshot || exerciseDef?.name || `Exercise #${te.id}`;

  return (
    <Box
      mb={2}
      sx={{
        '& .ex-actions': { opacity: 0, transition: 'opacity 0.15s' },
        '&:hover .ex-actions': { opacity: 1 },
      }}
    >
      <Box display="flex" alignItems="center" justifyContent="space-between">
        <Typography variant="body1" fontWeight={600}>{name}</Typography>
        <Box className="ex-actions">
          <IconButton size="small" color="error" onClick={() => onDelete(te.id)} aria-label="remove exercise">
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>
      <List dense disablePadding>
        {(te.approaches || []).map((a) => (
          <ApproachRow
            key={a.id}
            approach={a}
            exerciseDef={exerciseDef}
            onUpdate={handleUpdateApproach}
            onDelete={handleDeleteApproach}
          />
        ))}
      </List>
      {addingApproach ? (
        <Box display="flex" gap={1} alignItems="center" mt={1} flexWrap="wrap">
          {exerciseDef?.uses_weight && (
            <TextField size="small" label="kg" value={newApproach.weight} onChange={(e) => setNewApproach((p) => ({ ...p, weight: e.target.value }))} type="number" sx={{ width: 80 }} inputProps={{ min: 0 }} />
          )}
          {(exerciseDef?.uses_reps || !exerciseDef) && (
            <TextField size="small" label="Reps" value={newApproach.reps} onChange={(e) => setNewApproach((p) => ({ ...p, reps: e.target.value }))} type="number" sx={{ width: 80 }} inputProps={{ min: 0 }} />
          )}
          {exerciseDef?.uses_duration && (
            <TextField size="small" label="Seconds" value={newApproach.duration_seconds} onChange={(e) => setNewApproach((p) => ({ ...p, duration_seconds: e.target.value }))} type="number" sx={{ width: 80 }} inputProps={{ min: 0 }} />
          )}
          <Button size="small" variant="outlined" onClick={handleAddApproach}>Add Set</Button>
          <Button size="small" onClick={() => setAddingApproach(false)}>Cancel</Button>
        </Box>
      ) : (
        <Button size="small" startIcon={<AddIcon />} onClick={() => setAddingApproach(true)}>Add Set</Button>
      )}
    </Box>
  );
}

function TrainingCard({ training, allExercises, onEdit, onDelete, onSave, onRefresh }) {
  const [expanded, setExpanded] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [addExOpen, setAddExOpen] = useState(false);
  const [selectedEx, setSelectedEx] = useState(null);
  const [addPhotoOpen, setAddPhotoOpen] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const handleAddExercise = async () => {
    if (!selectedEx) return;
    await trainingsApi.addExercise(training.id, { exercise_id: selectedEx.id });
    setAddExOpen(false);
    setSelectedEx(null);
    onRefresh();
  };

  const handleDeleteExercise = async (teId) => {
    await trainingsApi.deleteTrainingExercise(training.id, teId);
    onRefresh();
  };

  const handleUploadPhoto = async () => {
    if (!photo) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('photo', photo);
      await trainingsApi.addPhoto(training.id, fd);
      setAddPhotoOpen(false);
      setPhoto(null);
      onRefresh();
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <Card sx={{
      mb: 2,
      position: 'relative',
      '& .card-actions': { opacity: 0, transition: 'opacity 0.15s' },
      '&:hover .card-actions': { opacity: 1 },
    }}>
      <Box className="card-actions" sx={{ position: 'absolute', top: 4, right: 4, zIndex: 1 }}>
        <IconButton size="small" onClick={(e) => setAnchorEl(e.currentTarget)} aria-label="training actions">
          <MoreVertIcon fontSize="small" />
        </IconButton>
        <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
          <MenuItem onClick={() => { setAnchorEl(null); setAddPhotoOpen(true); }}>
            <ListItemIcon><PhotoCameraIcon fontSize="small" /></ListItemIcon>
            Add Photo
          </MenuItem>
          <MenuItem onClick={() => { setAnchorEl(null); onSave(training); }}>
            <ListItemIcon><BookmarkBorderIcon fontSize="small" /></ListItemIcon>
            Save as Template
          </MenuItem>
          <MenuItem onClick={() => { setAnchorEl(null); onEdit(training); }}>
            <ListItemIcon><EditIcon fontSize="small" /></ListItemIcon>
            Edit
          </MenuItem>
          <MenuItem onClick={() => { setAnchorEl(null); onDelete(training); }} sx={{ color: 'error.main' }}>
            <ListItemIcon><DeleteIcon fontSize="small" color="error" /></ListItemIcon>
            Delete
          </MenuItem>
        </Menu>
      </Box>
      <CardContent
        onClick={() => setExpanded((p) => !p)}
        sx={{ cursor: 'pointer', userSelect: 'none', pb: expanded ? undefined : '16px !important' }}
      >
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
            <Chip
              label={training.training_type}
              color={TYPE_COLORS[training.training_type] || 'default'}
              size="small"
              sx={{ textTransform: 'capitalize' }}
            />
            {training.duration_minutes && (
              <Chip label={`${training.duration_minutes} min`} size="small" variant="outlined" />
            )}
            <Typography variant="caption" color="text.secondary">
              {training.started_at ? new Date(training.started_at).toLocaleString('en-US', {
                day: 'numeric', month: 'long', year: 'numeric',
                hour: '2-digit', minute: '2-digit',
              }) : ''}
            </Typography>
          </Box>
          <IconButton size="small" onClick={(e) => { e.stopPropagation(); setExpanded((p) => !p); }} aria-label="expand training">
            {expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          </IconButton>
        </Box>

        <Collapse in={expanded}>
          <Box mt={2} onClick={(e) => e.stopPropagation()}>
            {(training.training_exercises || []).length === 0 && (
              <Typography variant="body2" color="text.secondary" mb={1}>No exercises added.</Typography>
            )}
            {(training.training_exercises || []).map((te) => (
              <Box key={te.id}>
                <TrainingExerciseSection
                  te={te}
                  allExercises={allExercises}
                  trainingId={training.id}
                  onDelete={handleDeleteExercise}
                  onRefresh={onRefresh}
                />
                <Divider sx={{ mb: 1 }} />
              </Box>
            ))}
            <Button size="small" startIcon={<AddIcon />} onClick={() => setAddExOpen(true)}>
              Add Exercise
            </Button>
          </Box>
        </Collapse>
      </CardContent>

      {/* Add Exercise Dialog */}
      <Dialog open={addExOpen} onClose={() => setAddExOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Add Exercise</DialogTitle>
        <DialogContent>
          <Autocomplete
            options={allExercises}
            getOptionLabel={(o) => o.name || ''}
            value={selectedEx}
            onChange={(_, v) => setSelectedEx(v)}
            renderInput={(params) => <TextField {...params} label="Exercise" autoFocus sx={{ mt: 1 }} />}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddExOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleAddExercise} disabled={!selectedEx}>Add</Button>
        </DialogActions>
      </Dialog>

      {/* Add Photo Dialog */}
      <Dialog open={addPhotoOpen} onClose={() => setAddPhotoOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Add Training Photo</DialogTitle>
        <DialogContent>
          <Button variant="outlined" component="label" fullWidth sx={{ mt: 1 }}>
            {photo ? photo.name : 'Choose Photo'}
            <input type="file" hidden accept="image/*" onChange={(e) => setPhoto(e.target.files[0] || null)} />
          </Button>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddPhotoOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleUploadPhoto} disabled={!photo || uploadingPhoto}>
            {uploadingPhoto ? 'Uploading…' : 'Upload'}
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}

export default function TrainingsPage() {
  const { registerFab } = useFabContext();
  const [tab, setTab] = useState(0);

  // Filters & sort
  const [filterType, setFilterType] = useState('');
  const [filterDate, setFilterDate] = useState('all'); // 'all' | 'today'
  const [sortOrder, setSortOrder] = useState('desc');  // 'desc' = newest first

  // Trainings
  const [trainings, setTrainings] = useState([]);
  const [allExercises, setAllExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState(EMPTY_TRAINING);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saveDialog, setSaveDialog] = useState(null);
  const [saveName, setSaveName] = useState('');
  const [alert, setAlert] = useState('');

  // Saved templates
  const [savedTrainings, setSavedTrainings] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [loadDialog, setLoadDialog] = useState(null);
  const [loadType, setLoadType] = useState('power');
  const [loadStartedAt, setLoadStartedAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [editSavedDialog, setEditSavedDialog] = useState(null);
  const [editSavedForm, setEditSavedForm] = useState({ name: '', is_public: false });
  const [deleteSavedTarget, setDeleteSavedTarget] = useState(null);

  useEffect(() => {
    registerFab(tab === 0 ? openCreate : null);
    return () => registerFab(null);
  }, [tab]);

  const load = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const [trainRes, exRes] = await Promise.allSettled([
        trainingsApi.list(),
        trainingsApi.listExercises(),
      ]);
      if (trainRes.status === 'fulfilled') {
        const data = trainRes.value.data;
        setTrainings(Array.isArray(data) ? data : data?.results || []);
      }
      if (exRes.status === 'fulfilled') {
        const data = exRes.value.data;
        setAllExercises(Array.isArray(data) ? data : data?.results || []);
      }
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  const loadSaved = async () => {
    setSavedLoading(true);
    try {
      const res = await trainingsApi.listSaved();
      const data = res.data;
      setSavedTrainings(Array.isArray(data) ? data : data?.results || []);
    } finally {
      setSavedLoading(false);
    }
  };

  useEffect(() => { load(true); }, []);
  useEffect(() => { if (tab === 1) loadSaved(); }, [tab]);

  const openCreate = () => {
    setEditItem(null);
    setForm(EMPTY_TRAINING);
    setFormError('');
    setDialogOpen(true);
  };

  const openEdit = (item) => {
    setEditItem(item);
    setForm({
      training_type: item.training_type || 'power',
      started_at: item.started_at ? item.started_at.slice(0, 16) : new Date().toISOString().slice(0, 16),
      duration_minutes: item.duration_minutes ?? '',
    });
    setFormError('');
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setFormError('');
    const safe = sanitizeFormData({
      training_type: form.training_type,
      started_at: new Date(form.started_at).toISOString(),
      duration_minutes: form.duration_minutes !== '' ? Number(form.duration_minutes) : undefined,
    });

    setSaving(true);
    try {
      if (editItem) {
        await trainingsApi.update(editItem.id, safe);
      } else {
        await trainingsApi.create(safe);
      }
      setDialogOpen(false);
      load();
      setAlert(editItem ? 'Training updated.' : 'Training created.');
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
      await trainingsApi.delete(deleteTarget.id);
      setDeleteTarget(null);
      load();
    } catch {
      setAlert('Failed to delete.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const handleSaveTemplate = async () => {
    if (!saveName.trim()) return;
    const safe = sanitizeFormData({ training_id: saveDialog.id, name: saveName });
    try {
      await trainingsApi.saveTraining(safe);
      setSaveDialog(null);
      setSaveName('');
      setAlert('Training saved as template.');
      setTimeout(() => setAlert(''), 3000);
    } catch {
      setAlert('Failed to save template.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const handleLoadSaved = async () => {
    try {
      const safe = sanitizeFormData({
        training_type: loadType,
        started_at: new Date(loadStartedAt).toISOString(),
      });
      await trainingsApi.loadSaved(loadDialog.id, safe);
      setLoadDialog(null);
      setTab(0);
      load(true);
      setAlert('Template loaded as new training.');
      setTimeout(() => setAlert(''), 3000);
    } catch {
      setAlert('Failed to load template.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const handleEditSaved = async () => {
    const safe = sanitizeFormData({ name: editSavedForm.name, is_public: editSavedForm.is_public });
    try {
      await trainingsApi.updateSaved(editSavedDialog.id, safe);
      setEditSavedDialog(null);
      loadSaved();
    } catch {
      setAlert('Failed to update template.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const handleDeleteSaved = async () => {
    try {
      await trainingsApi.deleteSaved(deleteSavedTarget.id);
      setDeleteSavedTarget(null);
      loadSaved();
      setAlert('Template deleted.');
      setTimeout(() => setAlert(''), 3000);
    } catch {
      setAlert('Failed to delete template.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const displayedTrainings = trainings
    .filter((t) => {
      if (filterType && t.training_type !== filterType) return false;
      if (filterDate === 'today' && !t.started_at?.startsWith(todayStr)) return false;
      return true;
    })
    .sort((a, b) => {
      const da = new Date(a.started_at || 0).getTime();
      const db = new Date(b.started_at || 0).getTime();
      return sortOrder === 'desc' ? db - da : da - db;
    });

  return (
    <Box>
      {alert && <Alert severity="info" sx={{ mb: 2 }} onClose={() => setAlert('')}>{alert}</Alert>}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Sessions" />
        <Tab label="Saved Templates" />
      </Tabs>

      {/* ── Sessions ── */}
      {tab === 0 && (
        loading ? (
          <Box display="flex" justifyContent="center" pt={6}><CircularProgress /></Box>
        ) : (
          <>
            {/* Filter bar */}
            <Box display="flex" gap={1.5} flexWrap="wrap" alignItems="center" mb={2}>
              <ToggleButtonGroup
                size="small" exclusive
                value={filterDate}
                onChange={(_, v) => { if (v !== null) setFilterDate(v); }}
              >
                <ToggleButton value="all">All</ToggleButton>
                <ToggleButton value="today">Today</ToggleButton>
              </ToggleButtonGroup>

              <ToggleButtonGroup
                size="small" exclusive
                value={filterType}
                onChange={(_, v) => setFilterType(v ?? '')}
              >
                <ToggleButton value="">All Types</ToggleButton>
                {TRAINING_TYPES.map((t) => (
                  <ToggleButton key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t}</ToggleButton>
                ))}
              </ToggleButtonGroup>

              <ToggleButtonGroup
                size="small" exclusive
                value={sortOrder}
                onChange={(_, v) => { if (v !== null) setSortOrder(v); }}
              >
                <ToggleButton value="desc">Newest</ToggleButton>
                <ToggleButton value="asc">Oldest</ToggleButton>
              </ToggleButtonGroup>
            </Box>

            {displayedTrainings.length === 0 ? (
              <Box textAlign="center" py={6}>
                <FitnessCenterIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
                <Typography color="text.secondary">
                  {trainings.length === 0 ? 'No trainings logged yet.' : 'No trainings match the filters.'}
                </Typography>
                {trainings.length === 0 && (
                  <Button variant="outlined" sx={{ mt: 2 }} startIcon={<AddIcon />} onClick={openCreate}>
                    Log your first training
                  </Button>
                )}
              </Box>
            ) : (
              displayedTrainings.map((t) => (
                <TrainingCard
                  key={t.id}
                  training={t}
                  allExercises={allExercises}
                  onEdit={openEdit}
                  onDelete={setDeleteTarget}
                  onSave={(tr) => { setSaveDialog(tr); setSaveName(''); }}
                  onRefresh={load}
                />
              ))
            )}
          </>
        )
      )}

      {/* ── Saved Templates ── */}
      {tab === 1 && (
        savedLoading ? (
          <Box display="flex" justifyContent="center" pt={6}><CircularProgress /></Box>
        ) : savedTrainings.length === 0 ? (
          <Box textAlign="center" py={6}>
            <BookmarkBorderIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
            <Typography color="text.secondary">No saved training templates yet.</Typography>
            <Typography variant="caption" color="text.secondary" display="block">
              Use "Save as Template" in any training session's menu.
            </Typography>
          </Box>
        ) : (
          <Grid container spacing={2}>
            {savedTrainings.map((st) => (
              <Grid size={{ xs: 12, sm: 6, md: 4 }} key={st.id}>
                <Card sx={{
                  position: 'relative',
                  '& .card-actions': { opacity: 0, transition: 'opacity 0.15s' },
                  '&:hover .card-actions': { opacity: 1 },
                }}>
                  <Box className="card-actions" sx={{ position: 'absolute', top: 4, right: 4, zIndex: 1, display: 'flex' }}>
                    <IconButton size="small" onClick={() => { setEditSavedDialog(st); setEditSavedForm({ name: st.name, is_public: st.is_public }); }} aria-label="edit template">
                      <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton size="small" color="error" onClick={() => setDeleteSavedTarget(st)} aria-label="delete template">
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Box>
                  <CardContent>
                    <Box display="flex" alignItems="center" gap={1} mb={1} pr={7}>
                      <Typography variant="subtitle1" fontWeight={600}>{st.name}</Typography>
                      {st.is_public && <Chip label="Public" size="small" color="primary" />}
                    </Box>
                    {(st.saved_exercises || []).map((ex) => (
                      <Box key={ex.id} mb={0.5}>
                        <Typography variant="body2" fontWeight={500}>
                          {ex.exercise_name_snapshot || `Exercise #${ex.id}`}
                        </Typography>
                        {(ex.saved_approaches || []).map((a, i) => {
                          const parts = [
                            a.weight != null ? `${a.weight}kg` : null,
                            a.reps != null ? `${a.reps} reps` : null,
                            a.duration_seconds != null ? `${a.duration_seconds}s` : null,
                          ].filter(Boolean);
                          return (
                            <Typography key={a.id} variant="caption" color="text.secondary" display="block" pl={1}>
                              Set {i + 1}: {parts.join(' · ') || '—'}
                            </Typography>
                          );
                        })}
                      </Box>
                    ))}
                    {(st.saved_exercises || []).length === 0 && (
                      <Typography variant="body2" color="text.secondary" mb={1}>No exercises.</Typography>
                    )}
                    <Button
                      size="small" variant="outlined" fullWidth sx={{ mt: 1.5 }}
                      startIcon={<BookmarkBorderIcon />}
                      onClick={() => { setLoadDialog(st); setLoadType('power'); setLoadStartedAt(new Date().toISOString().slice(0, 16)); }}
                    >
                      Load as Training
                    </Button>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )
      )}

      {/* Create/Edit Training Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{editItem ? 'Edit Training' : 'Log Training'}</DialogTitle>
        <DialogContent>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <Stack spacing={2} mt={1}>
            <FormControl fullWidth>
              <InputLabel>Training Type</InputLabel>
              <Select value={form.training_type} label="Training Type" onChange={(e) => setForm((p) => ({ ...p, training_type: e.target.value }))}>
                {TRAINING_TYPES.map((t) => <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField
              label="Started At" type="datetime-local" value={form.started_at}
              onChange={(e) => setForm((p) => ({ ...p, started_at: e.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Duration (minutes)" type="number" value={form.duration_minutes}
              onChange={(e) => setForm((p) => ({ ...p, duration_minutes: e.target.value }))}
              inputProps={{ min: 1, max: 600 }}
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

      {/* Save as template dialog */}
      <Dialog open={Boolean(saveDialog)} onClose={() => setSaveDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Save as Template</DialogTitle>
        <DialogContent>
          <TextField label="Template Name" value={saveName} onChange={(e) => setSaveName(e.target.value)} fullWidth autoFocus sx={{ mt: 1 }} inputProps={{ maxLength: 100 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSaveDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveTemplate}>Save</Button>
        </DialogActions>
      </Dialog>

      {/* Load saved training dialog */}
      <Dialog open={Boolean(loadDialog)} onClose={() => setLoadDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Load "{loadDialog?.name}"</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <FormControl fullWidth>
              <InputLabel>Training Type</InputLabel>
              <Select value={loadType} label="Training Type" onChange={(e) => setLoadType(e.target.value)}>
                {TRAINING_TYPES.map((t) => <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField
              label="Started At" type="datetime-local" value={loadStartedAt}
              onChange={(e) => setLoadStartedAt(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLoadDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleLoadSaved}>Load</Button>
        </DialogActions>
      </Dialog>

      {/* Edit saved training dialog */}
      <Dialog open={Boolean(editSavedDialog)} onClose={() => setEditSavedDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Edit Template</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField
              label="Name" value={editSavedForm.name}
              onChange={(e) => setEditSavedForm((p) => ({ ...p, name: e.target.value }))}
              fullWidth autoFocus inputProps={{ maxLength: 100 }}
            />
            <FormControlLabel
              control={<Switch checked={editSavedForm.is_public} onChange={(e) => setEditSavedForm((p) => ({ ...p, is_public: e.target.checked }))} />}
              label="Public"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditSavedDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={handleEditSaved}>Save</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Training"
        message="Delete this training session? This cannot be undone."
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
    </Box>
  );
}
