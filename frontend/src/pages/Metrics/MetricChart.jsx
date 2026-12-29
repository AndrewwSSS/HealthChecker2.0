import { useEffect, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { metricsApi } from '../../api/metrics';
import { Alert, Button, List, ListRow, Select, Spinner, StatTile, Text, TextField, Window } from '../../ui-kit';
import { formatValue, localDaysAgo, localToday, metricLabel, metricName, shortDate } from './metricsFormat';

// SVG attributes can't read CSS variables, so the theme colors are repeated here (see ui-kit/theme.css).
const COLORS = {
  line: '#4fc3ff', // --color-system: one series, contrast vs the window checked (>= 3:1)
  surface: '#0a1a34', // --color-glass: ring around the hovered dot
  ink: '#8fa9cc', // --color-mist: axis text
  grid: 'rgb(79 195 255 / 0.1)',
};
const MAX_POINTS_WITH_DOTS = 31; // above this, dots would crowd the line

function ChartTooltip({ active, payload, unit }) {
  if (!active || !payload?.length) return null;
  const { date, value } = payload[0].payload;
  return (
    <div className="border border-system/55 bg-glass/95 px-3 py-2 text-sm shadow-glow">
      <p className="text-mist">{shortDate(date)}</p>
      <p className="font-display font-semibold text-frost tabular-nums">{formatValue(value)} {unit}</p>
    </div>
  );
}

/** Analytics for one measurement type: stats, a line chart, and the same values as a list. */
export default function MetricChart({ types, typeId, onTypeChange }) {
  const [from, setFrom] = useState(() => localDaysAgo(30));
  const [to, setTo] = useState(localToday);
  const [result, setResult] = useState({ key: null, data: null, failed: false });
  const [showList, setShowList] = useState(false);
  const key = [typeId, from, to].join('|');
  const badRange = Boolean(from && to && from > to);

  useEffect(() => {
    if (!typeId || !from || !to || from > to) return undefined;
    let cancelled = false;
    metricsApi.analytics({ measurement_type_id: typeId, date_from: from, date_to: to })
      .then((res) => ({ data: res.data, failed: false }))
      .catch(() => ({ data: null, failed: true }))
      .then((r) => { if (!cancelled) setResult({ key: [typeId, from, to].join('|'), ...r }); });
    return () => { cancelled = true; };
  }, [typeId, from, to]);

  const data = result.key === key ? result.data : null;
  const history = data?.history || [];
  const unit = data?.unit ?? '';

  return (
    <div className="grid gap-7">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <Select
          label="Measurement"
          options={[{ value: '', label: 'Pick a measurement' }, ...types.map((t) => ({ value: String(t.id), label: metricLabel(t) }))]}
          value={typeId ? String(typeId) : ''}
          onChange={(e) => onTypeChange(e.target.value ? Number(e.target.value) : null)}
          className="w-full sm:w-60"
        />
        <TextField label="From" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="w-full sm:w-44" />
        <TextField label="To" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="w-full sm:w-44" />
      </div>

      {!typeId ? (
        <Text tone="muted">Pick a measurement to see how it changed.</Text>
      ) : badRange ? (
        <Alert>"From" must be on or before "To".</Alert>
      ) : result.key !== key ? (
        <div className="grid place-items-center pt-10"><Spinner label="Loading the chart" /></div>
      ) : result.failed ? (
        <Alert>Could not load the analytics. Please try again.</Alert>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <StatTile value={formatValue(data.latest)} unit={unit} label="Latest" />
            <StatTile value={formatValue(data.avg)} unit={unit} label="Average" />
            <StatTile value={formatValue(data.min)} unit={unit} label="Lowest" />
            <StatTile value={formatValue(data.max)} unit={unit} label="Highest" />
            <StatTile value={data.count} label={data.count === 1 ? 'Day recorded' : 'Days recorded'} />
          </div>

          <Window
            title={metricLabel({ name: data.measurement_type_name, unit })}
            description={`${shortDate(from)} to ${shortDate(to)}`}
            action={history.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setShowList((v) => !v)} aria-expanded={showList}>
                {showList ? 'Hide list' : 'Show values as a list'}
              </Button>
            )}
          >
            {history.length === 0 ? (
              <Text tone="muted">No values recorded in these days.</Text>
            ) : (
              <>
                {/* The chart is a picture for sighted users; the same values are in the list below. */}
                <div className="h-72" aria-hidden="true">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={history} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                      <CartesianGrid stroke={COLORS.grid} vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={shortDate}
                        tick={{ fill: COLORS.ink, fontSize: 12 }}
                        axisLine={{ stroke: COLORS.grid }}
                        tickLine={false}
                        minTickGap={24}
                        padding={{ left: 16, right: 8 }}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
                        tickFormatter={formatValue}
                        tick={{ fill: COLORS.ink, fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        width={48}
                      />
                      <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ stroke: COLORS.line, strokeOpacity: 0.4, strokeWidth: 1 }} />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke={COLORS.line}
                        strokeWidth={2}
                        dot={history.length <= MAX_POINTS_WITH_DOTS ? { r: 4, fill: COLORS.line, stroke: COLORS.surface, strokeWidth: 2 } : false}
                        activeDot={{ r: 5, fill: COLORS.line, stroke: COLORS.surface, strokeWidth: 2 }}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <Text tone="muted" size="sm" className="mt-2">
                  {history.length} {history.length === 1 ? 'value' : 'values'}. Hover or tap the chart for the value of a day.
                </Text>
                {showList && (
                  <List label={`${metricName(data.measurement_type_name)} values`} className="mt-4">
                    {[...history].reverse().map((h) => (
                      <ListRow key={h.date} title={shortDate(h.date)} aside={<Text as="span" size="sm">{formatValue(h.value)} {unit}</Text>} />
                    ))}
                  </List>
                )}
              </>
            )}
          </Window>
        </>
      )}
    </div>
  );
}
