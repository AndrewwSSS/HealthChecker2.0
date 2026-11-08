import { useEffect, useRef, useState } from 'react';
import {
  Box, Grid, Card, CardContent, Typography, CircularProgress,
  LinearProgress, Chip, Stack, Button, TextField, Alert
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import RestaurantIcon from '@mui/icons-material/Restaurant';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import MonitorHeartIcon from '@mui/icons-material/MonitorHeart';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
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
import { mealsApi } from '../../api/meals';
import { goalsApi } from '../../api/goals';
import { trainingsApi } from '../../api/trainings';
import { metricsApi } from '../../api/metrics';
import { useAuth } from '../../contexts/AuthContext';

const todayStr = new Date().toISOString().split('T')[0];

function StatCard({ title, value, unit, icon, color, onClick }) {
  return (
    <Card sx={{ cursor: onClick ? 'pointer' : 'default', height: '100%' }} onClick={onClick}>
      <CardContent>
        <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
          <Typography variant="body2" color="text.secondary">{title}</Typography>
          <Box sx={{ color }}>{icon}</Box>
        </Box>
        <Typography variant="h4" fontWeight={700}>
          {value ?? '–'}
          {unit && <Typography component="span" variant="body1" color="text.secondary" ml={0.5}>{unit}</Typography>}
        </Typography>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [meals, setMeals] = useState([]);
  const [goals, setGoals] = useState([]);
  const [goalStatsMap, setGoalStatsMap] = useState({});
  const [trainings, setTrainings] = useState([]);
  const [loading, setLoading] = useState(true);

  // Metrics state
  const [measurementTypes, setMeasurementTypes] = useState([]);
  const [metricValues, setMetricValues] = useState({});
  const [metricsStatus, setMetricsStatus] = useState('idle'); // 'idle'|'saving'|'saved'|'error'
  const metricsIsDirtyRef = useRef(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [mealsRes, goalsRes, goalStatsRes, trainingsRes, typesRes] = await Promise.allSettled([
          mealsApi.list({ date_from: todayStr, date_to: todayStr }),
          goalsApi.list({ is_active: true }),
          goalsApi.statistics(),
          trainingsApi.list(),
          metricsApi.listMeasurementTypes(),
        ]);

        if (mealsRes.status === 'fulfilled') {
          const data = mealsRes.value.data;
          setMeals(Array.isArray(data) ? data : data?.results || []);
        }
        if (goalsRes.status === 'fulfilled') {
          const data = goalsRes.value.data;
          setGoals(Array.isArray(data) ? data : data?.results || []);
        }
        if (goalStatsRes.status === 'fulfilled') {
          const map = {};
          for (const s of (goalStatsRes.value.data.statistics || [])) {
            map[s.goal_id] = s.actual_value;
          }
          setGoalStatsMap(map);
        }
        if (trainingsRes.status === 'fulfilled') {
          const data = trainingsRes.value.data;
          setTrainings(Array.isArray(data) ? data : data?.results || []);
        }
        if (typesRes.status === 'fulfilled') {
          const data = typesRes.value.data;
          setMeasurementTypes(Array.isArray(data) ? data : data?.results || []);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // Load today's metrics values once on mount
  useEffect(() => {
    metricsApi.getOrCreate({ date: todayStr })
      .then((res) => setMetricValues(res.data.measurements || {}))
      .catch(() => setMetricValues({}));
  }, []);

  const handleMetricChange = (name, val) => {
    metricsIsDirtyRef.current = true;
    setMetricValues((p) => ({ ...p, [name]: val }));
  };

  // Auto-save metrics 1.5s after last change
  useEffect(() => {
    if (!metricsIsDirtyRef.current) return;
    setMetricsStatus('saving');
    const t = setTimeout(async () => {
      try {
        const measurements = {};
        Object.entries(metricValues).forEach(([k, v]) => {
          if (v !== '' && v !== undefined && !isNaN(Number(v))) measurements[k] = Number(v);
        });
        await metricsApi.update({ date: todayStr, measurements });
        setMetricsStatus('saved');
        setTimeout(() => setMetricsStatus('idle'), 2000);
      } catch {
        setMetricsStatus('error');
        setTimeout(() => setMetricsStatus('idle'), 3000);
      }
    }, 1500);
    return () => { clearTimeout(t); setMetricsStatus('idle'); };
  }, [metricValues]);

  const totalCalories = meals.reduce((sum, m) => sum + (m.total_calories || 0) + (m.ai_calories || 0), 0);

  const todayTrainings = trainings.filter((t) => t.started_at?.startsWith(todayStr));

  if (loading) {
    return <Box display="flex" justifyContent="center" pt={8}><CircularProgress /></Box>;
  }

  return (
    <Box width="100%">
      <Typography variant="body2" color="text.secondary" mb={3}>
        {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
      </Typography>

      {/* Stat cards */}
      <Grid container spacing={2} mb={3}>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="Today's Calories" value={Math.round(totalCalories)} unit="kcal" icon={<LocalFireDepartmentIcon />} color="warning.main" onClick={() => navigate('/meals')} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="Meals Today" value={meals.length} icon={<RestaurantIcon />} color="primary.main" onClick={() => navigate('/meals')} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="Trainings Today" value={todayTrainings.length} icon={<FitnessCenterIcon />} color="secondary.main" onClick={() => navigate('/trainings')} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard title="Active Goals" value={goals.length} icon={<EmojiEventsIcon />} color="success.main" onClick={() => navigate('/goals')} />
        </Grid>
      </Grid>

      <Grid container spacing={2}>
        {/* Today's meals */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
                <Typography variant="h6">Today&apos;s Meals</Typography>
                <Button size="small" onClick={() => navigate('/meals')}>View All</Button>
              </Box>
              {meals.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No meals logged today.</Typography>
              ) : (
                <Stack spacing={1}>
                  {meals.map((m) => (
                    <Box key={m.id} display="flex" alignItems="center" justifyContent="space-between" py={0.5}>
                      <Box>
                        <Typography variant="body2" fontWeight={600} textTransform="capitalize">{m.meal_type}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {(m.products?.length || 0) + (m.dishes?.length || 0)} items
                        </Typography>
                      </Box>
                      <Chip size="small" label={`${Math.round((m.total_calories || 0) + (m.ai_calories || 0))} kcal`} />
                    </Box>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Active goals */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
                <Typography variant="h6">Active Goals</Typography>
                <Button size="small" onClick={() => navigate('/goals')}>View All</Button>
              </Box>
              {goals.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No active goals.</Typography>
              ) : (
                <Stack spacing={1.5}>
                  {goals.slice(0, 4).map((g) => {
                    const actual = goalStatsMap[g.id] ?? 0;
                    const pct = g.target_value > 0
                      ? Math.min(100, Math.round((actual / g.target_value) * 100))
                      : 0;
                    return (
                      <Box key={g.id}>
                        <Box display="flex" justifyContent="space-between" mb={0.5}>
                          <Typography variant="body2" fontWeight={500}>{g.name}</Typography>
                          <Typography variant="caption" color="text.secondary">{pct}%</Typography>
                        </Box>
                        <LinearProgress variant="determinate" value={pct} color="primary" />
                      </Box>
                    );
                  })}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Recent trainings */}
        <Grid size={12}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" justifyContent="space-between" mb={2}>
                <Typography variant="h6">Recent Trainings</Typography>
                <Button size="small" onClick={() => navigate('/trainings')}>View All</Button>
              </Box>
              {trainings.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No trainings logged yet.</Typography>
              ) : (
                <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
                  {trainings.slice(0, 5).map((t) => (
                    <Chip
                      key={t.id}
                      icon={<FitnessCenterIcon />}
                      label={`${t.training_type} — ${t.duration_minutes ?? '?'} min`}
                      variant="outlined"
                      color="secondary"
                    />
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Daily Metrics */}
        <Grid size={12}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" justifyContent="space-between" mb={2} flexWrap="wrap" gap={1}>
                <Box display="flex" alignItems="center" gap={1}>
                  <MonitorHeartIcon color="primary" />
                  <Typography variant="h6">Today&apos;s Metrics</Typography>
                </Box>
                <Box display="flex" alignItems="center" gap={1.5}>
                  {metricsStatus === 'saving' && (
                    <Box display="flex" alignItems="center" gap={0.5}>
                      <CircularProgress size={12} />
                      <Typography variant="caption" color="text.secondary">Saving…</Typography>
                    </Box>
                  )}
                  {metricsStatus === 'saved' && (
                    <Typography variant="caption" color="success.main">✓ Saved</Typography>
                  )}
                  {metricsStatus === 'error' && (
                    <Typography variant="caption" color="error.main">Save failed</Typography>
                  )}
                  <Button size="small" onClick={() => navigate('/metrics')}>Manage</Button>
                </Box>
              </Box>

              {measurementTypes.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No measurement types yet.{' '}
                  <Button size="small" onClick={() => navigate('/metrics')}>Create some</Button>
                </Typography>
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
                              <Grid size={isWater ? { xs: 12, sm: 6, md: 4 } : { xs: 6, sm: 4, md: 3 }} key={t.id}>
                                <TextField
                                  label={`${t.name} (${t.unit})`}
                                  value={metricValues[t.name] ?? ''}
                                  onChange={(e) => handleMetricChange(t.name, e.target.value)}
                                  type="number"
                                  fullWidth
                                  size="small"
                                  inputProps={{ step: 'any', min: 0 }}
                                />
                                {isWater && (
                                  <Box display="flex" gap={0.5} mt={0.75} flexWrap="wrap">
                                    {[-250, -100, -50, 50, 100, 250].map((step) => (
                                      <Button
                                        key={step}
                                        size="small"
                                        variant="outlined"
                                        color={step < 0 ? 'error' : 'primary'}
                                        onClick={() => handleMetricChange(
                                          t.name,
                                          String(Math.max(0, (Number(metricValues[t.name]) || 0) + step))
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
        </Grid>
      </Grid>
    </Box>
  );
}
