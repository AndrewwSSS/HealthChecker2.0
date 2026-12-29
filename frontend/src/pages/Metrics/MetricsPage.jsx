import { useEffect, useState } from 'react';
import { metricsApi } from '../../api/metrics';
import { sanitizeFormData } from '../../utils/sanitize';
import { apiErrorMessage } from '../../utils/apiErrors';
import { useToast } from '../../contexts/toast';
import {
  ActionMenu, Alert, Button, Chip, ConfirmDialog, Dialog, PageTitle, Select, Spinner, Tabs, Text, TextArea, TextField, Window,
} from '../../ui-kit';
import DailyRecord from './DailyRecord';
import MetricChart from './MetricChart';
import { CATEGORY_LABELS, metricName } from './metricsFormat';

const TABS = [
  { value: 'daily', label: 'Daily record' },
  { value: 'types', label: 'Measurement types' },
  { value: 'charts', label: 'Charts' },
];
const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label }));
const EMPTY_TYPE = { name: '', unit: '', category: 'body', description: '' };
const asList = (data) => (Array.isArray(data) ? data : data?.results || []);

export default function MetricsPage() {
  const toast = useToast();
  const [tab, setTab] = useState('daily');
  const [reload, setReload] = useState(0);
  const [types, setTypes] = useState({ loaded: false, items: [], failed: false });
  const [chartTypeId, setChartTypeId] = useState(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editType, setEditType] = useState(null);
  const [form, setForm] = useState(EMPTY_TYPE);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let cancelled = false;
    metricsApi.listMeasurementTypes({ limit: 200 })
      .then((res) => ({ items: asList(res.data), failed: false }))
      .catch(() => ({ items: [], failed: true }))
      .then((r) => { if (!cancelled) setTypes({ loaded: true, ...r }); });
    return () => { cancelled = true; };
  }, [reload]);

  const openCreate = () => {
    setEditType(null);
    setForm(EMPTY_TYPE);
    setFormError('');
    setDialogOpen(true);
  };

  const openEdit = (t) => {
    setEditType(t);
    setForm({ name: t.name, unit: t.unit, category: t.category || 'body', description: t.description || '' });
    setFormError('');
    setDialogOpen(true);
  };

  const openChart = (t) => {
    setChartTypeId(t.id);
    setTab('charts');
  };

  const setField = (name) => (e) => { setForm((p) => ({ ...p, [name]: e.target.value })); setFormError(''); };

  const handleSave = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    const unit = form.unit.trim();
    if (!name) { setFormError('Name is required.'); return; }
    if (!unit) { setFormError('Unit is required, e.g. kg, steps or ml.'); return; }
    setSaving(true);
    setFormError('');
    try {
      const data = sanitizeFormData({ ...form, name, unit });
      if (editType) await metricsApi.updateMeasurementType(editType.id, data);
      else await metricsApi.createMeasurementType(data);
      setDialogOpen(false);
      setReload((n) => n + 1);
      toast(`Measurement "${name}" ${editType ? 'updated' : 'created'}.`);
    } catch (err) {
      setFormError(apiErrorMessage(err, 'Could not save the measurement. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await metricsApi.deleteMeasurementType(target.id);
      if (chartTypeId === target.id) setChartTypeId(null);
      setReload((n) => n + 1);
      toast(`Measurement "${metricName(target.name)}" deleted.`);
    } catch (err) {
      toast(apiErrorMessage(err, 'Could not delete the measurement. Please try again.'), 'danger');
    }
  };

  return (
    <div className="grid gap-7">
      <PageTitle
        title="Metrics"
        description="Daily body, activity and nutrition values, and how they change."
        actions={tab === 'types' && <Button onClick={openCreate}>Add measurement type</Button>}
      />

      {!types.loaded ? (
        <div className="grid place-items-center pt-10"><Spinner label="Loading metrics" /></div>
      ) : types.failed ? (
        <Alert>Could not load the measurement types. Please reload the page.</Alert>
      ) : (
        <Tabs label="Metrics view" tabs={TABS} value={tab} onChange={setTab}>
          {tab === 'daily' && <DailyRecord types={types.items} />}

          {tab === 'types' && (types.items.length === 0 ? (
            <div className="grid justify-items-center gap-4 py-12 text-center">
              <Text tone="muted">No measurement types yet.</Text>
              <Button variant="ghost" onClick={openCreate}>Add a measurement type</Button>
            </div>
          ) : (
            <div className="grid items-start gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {types.items.map((t) => (
                <Window key={t.id} title={metricName(t.name)} description={t.unit} action={t.is_system ? <Chip>System</Chip> : null}>
                  <Chip tone="system">{CATEGORY_LABELS[t.category] || t.category}</Chip>
                  {t.description && <Text tone="muted" size="sm" className="mt-3 line-clamp-3">{t.description}</Text>}
                  <div className="mt-4 flex justify-between gap-2">
                    <Button size="sm" variant="ghost" onClick={() => openChart(t)} aria-label={`Chart of ${metricName(t.name)}`}>Chart</Button>
                    {!t.is_system && (
                      <ActionMenu
                        label={`More actions for ${metricName(t.name)}`}
                        items={[
                          { label: 'Edit', onSelect: () => openEdit(t) },
                          { label: 'Delete', tone: 'danger', onSelect: () => setDeleteTarget(t) },
                        ]}
                      />
                    )}
                  </div>
                </Window>
              ))}
            </div>
          ))}

          {tab === 'charts' && <MetricChart types={types.items} typeId={chartTypeId} onTypeChange={setChartTypeId} />}
        </Tabs>
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} title={editType ? 'Edit measurement' : 'New measurement'}>
        <form onSubmit={handleSave} noValidate className="grid gap-4">
          <TextField label="Name" value={form.name} onChange={setField('name')} required maxLength={50} autoFocus />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Unit" value={form.unit} onChange={setField('unit')} required maxLength={10} placeholder="kg, steps, ml" />
            <Select label="Category" options={CATEGORY_OPTIONS} value={form.category} onChange={setField('category')} />
          </div>
          <TextArea label="Description" value={form.description} onChange={setField('description')} rows={2} maxLength={500} />
          {formError && <Alert>{formError}</Alert>}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete measurement"
        message={`Delete "${metricName(deleteTarget?.name ?? '')}" and every value you recorded for it, on all days? This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
