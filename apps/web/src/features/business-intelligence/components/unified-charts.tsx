'use client';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
} from 'recharts';
import type { Measurement, Overview } from '../unified-schemas';
import { metricNames, display } from '../unified-format';
const colors = ['hsl(var(--primary))', '#0284c7', '#c2410c'];
const geometry = (v: Measurement) =>
  v.status === 'available' ? Number(v.value) : null;
export function MetricTrend({
  data,
  ids,
  title,
}: {
  data: Overview['daily'];
  ids: (keyof Overview['metrics'])[];
  title: string;
}) {
  const points = data.map((day) => ({
    date: day.date,
    ...Object.fromEntries(ids.map((id) => [id, geometry(day.metrics[id])])),
  }));
  return (
    <figure className="my-6 min-w-0">
      <figcaption className="mb-3 font-medium">{title}</figcaption>
      <p className="text-sm text-muted-foreground">
        Días UTC; huecos sin interpolar. Valores exactos y motivos en la tabla
        diaria.
      </p>
      <div className="h-64 min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={points}
            margin={{ top: 12, right: 20, bottom: 5, left: 5 }}
            accessibilityLayer
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" minTickGap={35} />
            <YAxis
              width={65}
              allowDecimals={
                ids.includes('average_rating') ||
                ids.includes('ctr') ||
                ids.some((id) => id.endsWith('_share'))
              }
            />
            <Tooltip
              content={({ active, label }) => {
                const day = data.find((d) => d.date === label);
                return active && day ? (
                  <div className="border bg-background p-3 text-sm">
                    <p>{day.date} UTC</p>
                    {ids.map((id) => (
                      <p key={id}>
                        {metricNames[id]}: {display(day.metrics[id])}
                      </p>
                    ))}
                  </div>
                ) : null;
              }}
            />
            <Legend />
            {ids.map((id, i) => (
              <Line
                key={id}
                name={metricNames[id]}
                dataKey={id}
                stroke={colors[i % colors.length]}
                dot={false}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
export function MetricBars({
  rows,
  title,
  onSelect,
}: {
  rows: { id: string; name: string; value: Measurement }[];
  title: string;
  onSelect?: (id: string) => void;
}) {
  return (
    <figure className="my-6 min-w-0">
      <figcaption className="font-medium">{title}</figcaption>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows.map((row) => ({ ...row, amount: geometry(row.value) }))}
            accessibilityLayer
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" hide={rows.length > 8} />
            <YAxis allowDecimals={false} />
            <Tooltip
              content={({ active, payload }) => {
                const id: unknown = payload?.[0]?.payload?.id;
                const row = rows.find((r) => r.id === id);
                return active && row ? (
                  <div className="border bg-background p-3 text-sm">
                    <p>
                      {row.name}: {display(row.value)}
                    </p>
                  </div>
                ) : null;
              }}
            />
            <Bar
              dataKey="amount"
              name="Cantidad"
              fill={colors[0]}
              isAnimationActive={false}
              onClick={(row) => {
                if (onSelect && typeof row.id === 'string') onSelect(row.id);
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {onSelect && (
        <p className="text-sm">
          Seleccioná una barra o el botón de su fila para filtrar. La tabla
          contiene los valores exactos.
        </p>
      )}
    </figure>
  );
}
