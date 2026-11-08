import { useEffect, useRef, useState } from 'react';
import {
  Box, Button, Card, CardContent, Typography, CircularProgress,
  Alert, Stack, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, Select, MenuItem, FormControl, InputLabel, Grid,
  IconButton, Chip, Tabs, Tab, Menu, ListItemIcon
} from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import AnalyticsIcon from '@mui/icons-material/Analytics';
import AccessibilityNewIcon from '@mui/icons-material/AccessibilityNew';
import DirectionsRunIcon from '@mui/icons-material/DirectionsRun';
import LocalDiningIcon from '@mui/icons-material/LocalDining';

const CATEGORY_ORDER = ['body', 'activity', 'nutrition'];
const CATEGORY_CONFIG = {
  body:      { label: 'Body',      icon: <AccessibilityNewIcon fontSize="small" /> },
  activity:  { label: 'Activity',  icon: <DirectionsRunIcon fontSize="small" /> },
  nutrition: { label: 'Nutrition', icon: <LocalDiningIcon fontSize="small" /> },
};

function groupByCategory(types) {
  const map = {};
  for (const t of types) {
    const cat = t.category || 'body';
    if (!map[cat]) map[cat] = [];
    map[cat].push(t);
  }
  return CATEGORY_ORDER.filter((c) => map[c]).map((c) => ({ cat: c, types: map[c] }));
}
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend
} from 'recharts';
import { metricsApi } from '../../api/metrics';
import { sanitizeFormData } from '../../utils/sanitize';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { useFabContext } from '../../contexts/FabContext';

const today = new Date().toISOString().slice(0, 10);

const CATEGORIES = ['body', 'activity', 'nutrition'];

function TabPanel({ value, index, children }) {
  return value === index ? <Box pt={2}>{children}</Box> : null;
}

export default function MetricsPage() {
  const { registerFab } = useFabContext();
  const [tab, setTab] = useState(0);
  const [metricsDate, setMetricsDate] = useState(today);
  const [measurementTypes, setMeasurementTypes] = useState([]);
  const [dailyRecord, setDailyRecord] = useState(null);
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle'|'saving'|'saved'|'error'
  const [alert, setAlert] = useState('');
  const valuesIsDirtyRef = useRef(false);

  // Type management
  const [typeDialog, setTypeDialog] = useState(false);
  const [editType, setEditType] = useState(null);
  const [typeForm, setTypeForm] = useState({ name: '', unit: '', category: 'body', description: '' });
  const [typeError, setTypeError] = useState('');
  const [deleteTypeTarget, setDeleteTypeTarget] = useState(null);
  const [menu, setMenu] = useState({ anchorEl: null, item: null });

  const openMenu = (e, item) => { e.stopPropagation(); setMenu({ anchorEl: e.currentTarget, item }); };
  const closeMenu = () => setMenu({ anchorEl: null, item: null });

  // Analytics
  const [analyticsType, setAnalyticsType] = useState(null);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().slice(0, 10);
  });
  const [dateTo, setDateTo] = useState(today);

  const loadTypes = async () => {
    const res = await metricsApi.listMeasurementTypes();
    const data = res.data;
    setMeasurementTypes(Array.isArray(data) ? data : data?.results || []);
  };

  const loadDaily = async (d = today) => {
    valuesIsDirtyRef.current = false;
    try {
      const res = await metricsApi.getOrCreate({ date: d });
      const record = res.data;
      setDailyRecord(record);
      setValues(record.measurements || {});
    } catch {
      setDailyRecord(null);
      setValues({});
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        await Promise.all([loadTypes(), loadDaily(metricsDate)]);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  useEffect(() => {
    loadDaily(metricsDate);
  }, [metricsDate]);

  const handleValueChange = (typeId, val) => {
    valuesIsDirtyRef.current = true;
    setValues((p) => ({ ...p, [typeId]: val }));
  };

  // Auto-save 1.5s after last change
  useEffect(() => {
    if (!valuesIsDirtyRef.current) return;
    setSaveStatus('saving');
    const t = setTimeout(async () => {
      try {
        const measurements = {};
        Object.entries(values).forEach(([k, v]) => {
          if (v !== '' && v !== undefined && !isNaN(Number(v))) measurements[k] = Number(v);
        });
        await metricsApi.update({ date: metricsDate, measurements });
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('idle'), 2000);
      } catch {
        setSaveStatus('error');
        setTimeout(() => setSaveStatus('idle'), 3000);
      }
    }, 1500);
    return () => { clearTimeout(t); setSaveStatus('idle'); };
  }, [values]);

  const openCreateType = () => {
    setEditType(null);
    setTypeForm({ name: '', unit: '', category: 'body', description: '' });
    setTypeError('');
    setTypeDialog(true);
  };

  useEffect(() => {
    registerFab(tab === 1 ? openCreateType : null);
    return () => registerFab(null);
  }, [tab]);

  const openEditType = (t) => {
    setEditType(t);
    setTypeForm({ name: t.name, unit: t.unit, category: t.category, description: t.description || '' });
    setTypeError('');
    setTypeDialog(true);
  };

  const handleSaveType = async () => {
    setTypeError('');
    if (!typeForm.name.trim()) { setTypeError('Name is required.'); return; }
    if (!typeForm.unit.trim()) { setTypeError('Unit is required.'); return; }

    const safe = sanitizeFormData(typeForm);
    try {
      if (editType) {
        await metricsApi.updateMeasurementType(editType.id, safe);
      } else {
        await metricsApi.createMeasurementType(safe);
      }
      setTypeDialog(false);
      loadTypes();
    } catch (err) {
      const data = err.response?.data;
      setTypeError(data ? Object.values(data).flat().join(' ') : 'Save failed.');
    }
  };

  const handleDeleteType = async () => {
    try {
      await metricsApi.deleteMeasurementType(deleteTypeTarget.id);
      setDeleteTypeTarget(null);
      loadTypes();
    } catch {
      setAlert('Cannot delete — may be in use.');
      setTimeout(() => setAlert(''), 3000);
    }
  };

  const loadAnalytics = async (typeId) => {
    setAnalyticsLoading(true);
    setAnalyticsData(null);
    try {
      const res = await metricsApi.analytics({
        measurement_type_id: typeId,
        date_from: dateFrom,
        date_to: dateTo,
      });
      setAnalyticsData(res.data);
    } catch {
      setAnalyticsData(null);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const handleViewAnalytics = (t) => {
    setAnalyticsType(t);
    setTab(2);
    loadAnalytics(t.id);
  };

  if (loading) {
    return <Box display="flex" justifyContent="center" pt={8}><CircularProgress /></Box>;
  }

  return (
    <Box>
      <Typography variant="h5" fontWeight={700} mb={2}>Daily Metrics</Typography>

      {alert && <Alert severity="info" sx={{ mb: 2 }} onClose={() => setAlert('')}>{alert}</Alert>}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Daily Record" />
        <Tab label="Measurement Types" />
        <Tab label="Analytics" />
      </Tabs>

      {/* Daily Record */}
      <TabPanel value={tab} index={0}>
        <Card>
          <CardContent>
            <Box display="flex" alignItems="center" justifyContent="space-between" mb={3} flexWrap="wrap" gap={1}>
              <TextField
                type="date"
                label="Date"
                value={metricsDate}
                onChange={(e) => setMetricsDate(e.target.value)}
                size="small"
                InputLabelProps={{ shrink: true }}
                inputProps={{ max: '2099-12-31', min: '2000-01-01' }}
              />
              <Box display="flex" alignItems="center" gap={0.75} minHeight={32}>
                {saveStatus === 'saving' && (
                  <Box display="flex" alignItems="center" gap={0.5}>
                    <CircularProgress size={12} />
                    <Typography variant="caption" color="text.secondary">Saving…</Typography>
                  </Box>
                )}
                {saveStatus === 'saved' && (
                  <Typography variant="caption" color="success.main">✓ Saved</Typography>
                )}
                {saveStatus === 'error' && (
                  <Typography variant="caption" color="error.main">Save failed</Typography>
                )}
              </Box>
            </Box>
            {measurementTypes.length === 0 ? (
              <Typography color="text.secondary">No measurement types. Create some in the &quot;Measurement Types&quot; tab.</Typography>
            ) : (
              <Stack spacing={3}>
                {groupByCategory(measurementTypes).map(({ cat, types }) => {
                  const cfg = CATEGORY_CONFIG[cat] || { label: cat, icon: null };
                  return (
                    <Box key={cat}>
                      <Box display="flex" alignItems="center" gap={0.75} mb={1.5} color="text.secondary">
                        {cfg.icon}
                        <Typography variant="caption" fontWeight={700} textTransform="uppercase" letterSpacing={0.8}>
                          {cfg.label}
                        </Typography>
                      </Box>
                      <Grid container spacing={2}>
                        {types.map((t) => {
                          const isWater = t.name.toLowerCase() === 'water';
                          return (
                            <Grid size={isWater ? { xs: 12, sm: 8, md: 6 } : { xs: 12, sm: 6, md: 4 }} key={t.id}>
                              <TextField
                                label={`${t.name} (${t.unit})`}
                                value={values[t.name] ?? ''}
                                onChange={(e) => handleValueChange(t.name, e.target.value)}
                                type="number"
                                fullWidth
                                size="small"
                                inputProps={{ step: 'any', min: 0, max: 999999 }}
                                helperText={t.description}
                              />
                              {isWater && (
                                <Box display="flex" gap={0.5} mt={0.75} flexWrap="wrap">
                                  {[-250, -100, -50, 50, 100, 250].map((step) => (
                                    <Button
                                      key={step}
                                      size="small"
                                      variant="outlined"
                                      color={step < 0 ? 'error' : 'primary'}
                                      onClick={() => handleValueChange(
                                        t.name,
                                        String(Math.max(0, (Number(values[t.name]) || 0) + step))
                                      )}
                                      sx={{ minWidth: 0, px: 0.75, fontSize: '0.7rem', lineHeight: 1.6 }}
                                    >
                                      {step > 0 ? `+${step}` : step}
                                    </Button>
                                  ))}
                                </Box>
                              )}
                            </Grid>
                          );
                        })}
                      </Grid>
                    </Box>
                  );
                })}
              </Stack>
            )}
          </CardContent>
        </Card>
      </TabPanel>

      {/* Measurement Types */}
      <TabPanel value={tab} index={1}>
        <Grid container spacing={2}>
          {measurementTypes.map((t) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={t.id}>
              <Card sx={{
                position: 'relative',
                '& .card-actions': { opacity: 0, transition: 'opacity 0.15s' },
                '&:hover .card-actions': { opacity: 1 },
              }}>
                <Box className="card-actions" sx={{ position: 'absolute', top: 4, right: 4, zIndex: 1 }}>
                  <IconButton size="small" onClick={(e) => openMenu(e, t)} aria-label="type actions">
                    <MoreVertIcon fontSize="small" />
                  </IconButton>
                </Box>
                <CardContent>
                  <Typography variant="subtitle2" fontWeight={600}>{t.name}</Typography>
                  <Typography variant="caption" color="text.secondary">{t.unit}</Typography>
                  <Box mt={0.5}>
                    <Chip label={t.category} size="small" variant="outlined" color="primary" />
                  </Box>
                  {t.description && (
                    <Typography variant="caption" display="block" color="text.secondary" mt={0.5}>
                      {t.description}
                    </Typography>
                  )}
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </TabPanel>

      {/* Analytics */}
      <TabPanel value={tab} index={2}>
        <Card sx={{ mb: 2 }}>
          <CardContent>
            <Box display="flex" gap={2} flexWrap="wrap" alignItems="flex-end" mb={2}>
              <FormControl size="small" sx={{ minWidth: 200 }}>
                <InputLabel>Measurement Type</InputLabel>
                <Select
                  value={analyticsType?.id || ''}
                  label="Measurement Type"
                  onChange={(e) => {
                    const t = measurementTypes.find((m) => m.id === e.target.value);
                    setAnalyticsType(t || null);
                  }}
                >
                  {measurementTypes.map((t) => (
                    <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField type="date" label="From" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} size="small" InputLabelProps={{ shrink: true }} />
              <TextField type="date" label="To" value={dateTo} onChange={(e) => setDateTo(e.target.value)} size="small" InputLabelProps={{ shrink: true }} />
              <Button variant="contained" startIcon={<AnalyticsIcon />} onClick={() => analyticsType && loadAnalytics(analyticsType.id)} disabled={!analyticsType}>
                Load
              </Button>
            </Box>

            {analyticsLoading && <CircularProgress />}
            {analyticsData && (
              <>
                <Grid container spacing={2} mb={2}>
                  {[
                    { label: 'Min', value: analyticsData.min },
                    { label: 'Max', value: analyticsData.max },
                    { label: 'Avg', value: analyticsData.avg?.toFixed(1) },
                    { label: 'Latest', value: analyticsData.latest },
                    { label: 'Records', value: analyticsData.count },
                  ].map(({ label, value }) => (
                    <Grid size={{ xs: 6, sm: 4, md: true }} key={label}>
                      <Box textAlign="center" p={1} bgcolor="background.default" borderRadius={1}>
                        <Typography variant="h6" fontWeight={700}>{value ?? '–'}</Typography>
                        <Typography variant="caption" color="text.secondary">{label}</Typography>
                      </Box>
                    </Grid>
                  ))}
                </Grid>
                {analyticsData.history?.length > 0 && (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={analyticsData.history}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="value"
                        name={`${analyticsData.measurement_type_name} (${analyticsData.unit})`}
                        stroke="#2E7D32"
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </TabPanel>

      {/* Type Dialog */}
      <Dialog open={typeDialog} onClose={() => setTypeDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editType ? 'Edit Measurement Type' : 'New Measurement Type'}</DialogTitle>
        <DialogContent>
          {typeError && <Alert severity="error" sx={{ mb: 2 }}>{typeError}</Alert>}
          <Stack spacing={2} mt={1}>
            <TextField label="Name" value={typeForm.name} onChange={(e) => setTypeForm((p) => ({ ...p, name: e.target.value }))} required inputProps={{ maxLength: 100 }} />
            <TextField label="Unit (e.g. kg, steps, ml)" value={typeForm.unit} onChange={(e) => setTypeForm((p) => ({ ...p, unit: e.target.value }))} required inputProps={{ maxLength: 20 }} />
            <FormControl fullWidth>
              <InputLabel>Category</InputLabel>
              <Select value={typeForm.category} label="Category" onChange={(e) => setTypeForm((p) => ({ ...p, category: e.target.value }))}>
                {CATEGORIES.map((c) => <MenuItem key={c} value={c} sx={{ textTransform: 'capitalize' }}>{c}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField label="Description" value={typeForm.description} onChange={(e) => setTypeForm((p) => ({ ...p, description: e.target.value }))} multiline rows={2} inputProps={{ maxLength: 500 }} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTypeDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveType}>Save</Button>
        </DialogActions>
      </Dialog>

      <Menu anchorEl={menu.anchorEl} open={Boolean(menu.anchorEl)} onClose={closeMenu}>
        <MenuItem onClick={() => { closeMenu(); handleViewAnalytics(menu.item); }}>
          <ListItemIcon><AnalyticsIcon fontSize="small" color="primary" /></ListItemIcon>
          View Analytics
        </MenuItem>
        {menu.item && !menu.item.is_system && [
          <MenuItem key="edit" onClick={() => { closeMenu(); openEditType(menu.item); }}>
            <ListItemIcon><EditIcon fontSize="small" /></ListItemIcon>
            Edit
          </MenuItem>,
          <MenuItem key="delete" onClick={() => { closeMenu(); setDeleteTypeTarget(menu.item); }} sx={{ color: 'error.main' }}>
            <ListItemIcon><DeleteIcon fontSize="small" color="error" /></ListItemIcon>
            Delete
          </MenuItem>,
        ]}
      </Menu>

      <ConfirmDialog
        open={Boolean(deleteTypeTarget)}
        title="Delete Measurement Type"
        message={`Delete "${deleteTypeTarget?.name}"? This cannot be undone.`}
        onConfirm={handleDeleteType}
        onCancel={() => setDeleteTypeTarget(null)}
      />
    </Box>
  );
}
