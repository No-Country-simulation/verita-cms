import type { Overview, Breakdowns } from './unified-schemas';
import { metricIds } from './unified-schemas';
import { metricNames } from './unified-format';
type Cell = string | number | null;
export function csvArtifact(name: string, headers: string[], rows: Cell[][]) {
  function cell(value: Cell) {
    let text = value === null ? '' : String(value);
    if (typeof value === 'string' && /^[\s\u0000-\u001f]*[=+@-]/u.test(text))
      text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }
  return {
    filename: name + '.csv',
    content:
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') +
      '\r\n',
  };
}
export function saveCsv(artifact: { filename: string; content: string }) {
  const url = URL.createObjectURL(
    new Blob([artifact.content], { type: 'text/csv;charset=utf-8' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = artifact.filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
export function overviewCsv(data: Overview, report: 'summary' | 'daily') {
  const headers = [
    'desde_utc',
    'hasta_utc',
    'filtros',
    'corte_utc',
    'reconciliacion_utc',
    'catalogo',
    'procedencia',
  ];
  const meta = [
    data.range.from,
    data.range.to,
    JSON.stringify(data.filters),
    data.provenance.closingCut?.snapshotAt ?? null,
    data.provenance.engagementReconciliation?.publishedAt ?? null,
    data.catalogVersion,
    JSON.stringify(data.provenance),
  ];
  const rows: Cell[][] = [];
  if (report === 'summary')
    for (const id of metricIds) {
      const v = data.metrics[id],
        p = data.previous.metrics[id],
        c = data.comparisons[id];
      rows.push([
        id,
        metricNames[id],
        v.value,
        v.reason,
        p.value,
        p.reason,
        c.absolute.value,
        c.absolute.reason,
        c.relativePercent.value,
        c.relativePercent.reason,
      ]);
    }
  else
    for (const day of data.daily)
      for (const id of metricIds) {
        const v = day.metrics[id];
        rows.push([day.date, day.sourceSnapshotAt, id, v.value, v.reason]);
      }
  return csvArtifact(
    `bi-${report}_${data.range.from}_${data.range.to}`,
    [
      ...headers,
      ...(report === 'summary'
        ? [
            'metrica',
            'nombre',
            'valor',
            'motivo',
            'valor_previo',
            'motivo_previo',
            'variacion_absoluta',
            'motivo_variacion',
            'variacion_relativa_porcentaje',
            'motivo_relativo',
          ]
        : ['fecha_utc', 'corte_diario_utc', 'metrica', 'valor', 'motivo']),
    ],
    rows.map((row) => [...meta, ...row]),
  );
}
export function breakdownCsv(
  data: Breakdowns,
  dimension:
    | 'categories'
    | 'tags'
    | 'states'
    | 'ratings'
    | 'sources'
    | 'ranking',
) {
  const selected = data[dimension];
  const rows = Array.isArray(selected) ? selected : selected.items;
  const limited = Array.isArray(selected) ? null : selected;
  return csvArtifact(
    `bi-${dimension}_${data.range.from}_${data.range.to}`,
    [
      'desde_utc',
      'hasta_utc',
      'filtros',
      'procedencia',
      'grupos_totales',
      'truncado',
      'id',
      'nombre',
      'cantidad',
      'motivo_cantidad',
      'rating',
      'motivo_rating',
      'vistas',
      'motivo_vistas',
      'clics',
      'motivo_clics',
      'reproducciones',
      'motivo_reproducciones',
      'ctr',
      'motivo_ctr',
    ],
    rows.map((row) => [
      data.range.from,
      data.range.to,
      JSON.stringify(data.filters),
      JSON.stringify(data.provenance),
      limited?.totalGroups ?? String(rows.length),
      String(limited?.truncated ?? false),
      'testimonialId' in row
        ? row.testimonialId
        : 'id' in row
          ? row.id
          : row.code,
      'name' in row ? row.name : '',
      'count' in row ? row.count.value : null,
      'count' in row ? row.count.reason : null,
      'averageRating' in row ? row.averageRating.value : null,
      'averageRating' in row ? row.averageRating.reason : null,
      row.views.value,
      row.views.reason,
      row.clicks.value,
      row.clicks.reason,
      row.plays.value,
      row.plays.reason,
      row.ctr.value,
      row.ctr.reason,
    ]),
  );
}
