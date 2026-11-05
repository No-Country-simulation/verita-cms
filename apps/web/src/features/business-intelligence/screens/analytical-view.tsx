'use client';
import { useCallback } from 'react';
import type { SessionFetch } from '@/lib/api/validated-response';
import { Button } from '@/components/ui/button';
import { useBiResource } from '../use-bi-resource';
import { getOverview, getBreakdowns, scopeParams } from '../unified-api';
import type { Scope, Overview, Breakdowns } from '../unified-schemas';
import { metricIds } from '../unified-schemas';
import { exact, display, metricNames, suffixFor } from '../unified-format';
import { BiFailure, Loading, DetailLink } from '../components/shared';
import { DataTable, ProvenanceNote } from '../components/unified-shared';
import { MetricTrend, MetricBars } from '../components/unified-charts';
import AnalyticalFilters from '../components/analytical-filters';
import { overviewCsv, breakdownCsv, saveCsv } from '../unified-csv';
import { testimonialLocation } from '@/features/testimonials/query';
export default function AnalyticalView({
  fetchApi,
  range,
  scope,
  view,
  refreshKey,
  onApply,
}: {
  fetchApi: SessionFetch;
  range: { from: string; to: string };
  scope: Scope;
  view: 'summary' | 'breakdowns';
  refreshKey: number;
  onApply: (range: { from: string; to: string }, scope: Scope) => void;
}) {
  const encoded = scopeParams(scope, range).toString();
  const load = useCallback(
    async (signal: AbortSignal) =>
      view === 'summary'
        ? {
            kind: 'summary' as const,
            data: (
              await getOverview(fetchApi, new URLSearchParams(encoded), signal)
            ).data,
          }
        : {
            kind: 'breakdowns' as const,
            data: (
              await getBreakdowns(
                fetchApi,
                new URLSearchParams(encoded),
                signal,
              )
            ).data,
          },
    [fetchApi, encoded, view],
  );
  const resource = useBiResource(load, true, null, refreshKey);
  const data = resource.data;
  return (
    <>
      <AnalyticalFilters
        key={encoded}
        fetchApi={fetchApi}
        range={range}
        scope={scope}
        onApply={onApply}
      />
      {Boolean(resource.error) && (
        <BiFailure
          error={resource.error}
          retained={Boolean(data)}
          onRetry={resource.reload}
        />
      )}
      {!data && !resource.error && <Loading />}
      {data && (
        <>
          <ProvenanceNote value={data.data.provenance} />
          {data.kind === 'summary' ? (
            <OverviewContent
              data={data.data}
              disabled={Boolean(resource.error) || resource.refreshing}
            />
          ) : (
            <BreakdownsContent
              data={data.data}
              disabled={Boolean(resource.error) || resource.refreshing}
              onSelect={(dimension, id) =>
                onApply(range, { ...scope, [dimension]: [id] })
              }
            />
          )}
        </>
      )}
    </>
  );
}
function OverviewContent({
  data,
  disabled,
}: {
  data: Overview;
  disabled: boolean;
}) {
  return (
    <>
      <div className="my-4 flex flex-wrap gap-3">
        <Button
          variant="outline"
          disabled={disabled}
          onClick={() => saveCsv(overviewCsv(data, 'summary'))}
        >
          Resumen CSV
        </Button>
        <Button
          variant="outline"
          disabled={disabled}
          onClick={() => saveCsv(overviewCsv(data, 'daily'))}
        >
          Serie diaria CSV
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metricIds.map((id) => {
          const value = data.metrics[id],
            change = data.comparisons[id];
          return (
            <section className="min-w-0 border p-4" key={id}>
              <h2 className="text-sm font-medium">{metricNames[id]}</h2>
              <p className="mt-3 break-words text-2xl tabular-nums">
                {display(value, suffixFor(id))}
              </p>
              <p className="mt-2 text-xs">
                {data.range.from} a {data.range.to} UTC ·{' '}
                {id.startsWith('inventory') ||
                id.endsWith('_share') ||
                id === 'average_rating'
                  ? 'Inventario al corte'
                  : 'Eventos del período'}
              </p>
              <p className="mt-2 text-sm">
                Variación absoluta:{' '}
                {display(
                  change.absolute,
                  id.endsWith('_share') || id === 'ctr' ? ' pp' : '',
                )}
                . Relativa: {display(change.relativePercent, ' %')}.
              </p>
              <p className="mt-1 text-xs">
                Período anterior:{' '}
                {data.previous.range
                  ? `${data.previous.range.from} a ${data.previous.range.to}`
                  : 'No disponible'}{' '}
                · valor {display(data.previous.metrics[id], suffixFor(id))}
              </p>
            </section>
          );
        })}
      </div>
      <p className="mt-4 text-sm">
        CTR = clics / vistas × 100 y puede superar 100 %. No sumar inventarios
        entre cortes ni promediar porcentajes diarios.
      </p>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <MetricTrend
          data={data.daily}
          ids={['inventory_total']}
          title="Evolución de inventario"
        />
        <MetricTrend
          data={data.daily}
          ids={['average_rating']}
          title="Evolución de rating"
        />
        <MetricTrend
          data={data.daily}
          ids={['views', 'clicks', 'plays']}
          title="Interacciones por día"
        />
        <MetricTrend data={data.daily} ids={['ctr']} title="CTR diario (%)" />
      </div>
      <p className="text-sm">
        Inventario: atributos de cada corte diario. Interacciones: cohorte del
        corte de cierre con los filtros seleccionados.
      </p>
      <details className="border p-4">
        <summary className="cursor-pointer">
          Tabla diaria de métricas y cortes
        </summary>
        <DataTable
          caption="Métricas diarias exactas UTC"
          headers={[
            'Fecha UTC',
            'Corte UTC',
            ...metricIds.map((id) => metricNames[id]),
          ]}
        >
          {data.daily.map((day) => (
            <tr key={day.date}>
              <th scope="row" className="border-b p-3">
                {day.date}
              </th>
              <td className="border-b p-3">
                {day.sourceSnapshotAt ?? 'Sin corte'}
              </td>
              {metricIds.map((id) => (
                <td className="border-b p-3" key={id}>
                  {display(day.metrics[id], suffixFor(id))}
                </td>
              ))}
            </tr>
          ))}
        </DataTable>
      </details>
    </>
  );
}
function BreakdownsContent({
  data,
  disabled,
  onSelect,
}: {
  data: Breakdowns;
  disabled: boolean;
  onSelect: (dimension: 'categoryId' | 'tagId', id: string) => void;
}) {
  const groups = [
    ['states', 'Estados'],
    ['categories', 'Categorías'],
    ['tags', 'Etiquetas'],
    ['ratings', 'Rating'],
  ] as const;
  return (
    <div className="space-y-8">
      {groups.map(([key, title]) => {
        const rows = Array.isArray(data[key]) ? data[key] : data[key].items;
        const limited = Array.isArray(data[key]) ? null : data[key];
        return (
          <section className="min-w-0" key={key}>
            <h2 className="text-xl">{title}</h2>
            {key === 'tags' && data.tagsAvailability !== 'available' && (
              <p>Etiquetas no observadas; histórico incompleto.</p>
            )}
            {!data.provenance.closingCut && (
              <p>
                No hay corte disponible; no se interpreta como inventario vacío.
              </p>
            )}
            <p className="text-sm">
              {rows.length} filas
              {limited
                ? ` de ${exact(limited.totalGroups)} grupos · ${limited.truncated ? 'lista truncada a 50' : 'lista completa'}`
                : ''}
              . Las etiquetas pueden pertenecer a varios grupos; no sumar sus
              cantidades.
            </p>
            <Button
              variant="outline"
              disabled={disabled}
              onClick={() => saveCsv(breakdownCsv(data, key))}
            >
              {title} CSV
            </Button>
            <MetricBars
              title={`Distribución por ${title.toLowerCase()}`}
              rows={rows.map((row) => ({
                id: row.id,
                name: row.name,
                value: row.count,
              }))}
              {...(key === 'categories' || key === 'tags'
                ? {
                    onSelect: (id: string) =>
                      onSelect(
                        key === 'categories' ? 'categoryId' : 'tagId',
                        id,
                      ),
                  }
                : {})}
            />
            <DataTable
              caption={`Desglose por ${title.toLowerCase()}`}
              headers={[
                'Grupo',
                'Inventario',
                'Rating',
                'Vistas',
                'Clics',
                'Reproducciones',
                'CTR',
                'Acción',
              ]}
            >
              {rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row" className="border-b p-3 break-words">
                    {row.name}
                  </th>
                  {[
                    row.count,
                    row.averageRating,
                    row.views,
                    row.clicks,
                    row.plays,
                    row.ctr,
                  ].map((v, i) => (
                    <td className="border-b p-3" key={i}>
                      {display(v, i === 5 ? ' %' : '')}
                    </td>
                  ))}
                  <td className="border-b p-3">
                    {(key === 'categories' || key === 'tags') && (
                      <Button
                        variant="outline"
                        disabled={disabled}
                        onClick={() =>
                          onSelect(
                            key === 'categories' ? 'categoryId' : 'tagId',
                            row.id,
                          )
                        }
                      >
                        Filtrar {row.name}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </DataTable>
          </section>
        );
      })}
      <section>
        <h2 className="text-xl">Fuentes de engagement</h2>
        <Button
          variant="outline"
          disabled={disabled}
          onClick={() => saveCsv(breakdownCsv(data, 'sources'))}
        >
          Fuentes CSV
        </Button>
        <MetricBars
          title="Vistas por fuente"
          rows={data.sources.map((r) => ({
            id: r.code,
            name: r.code,
            value: r.views,
          }))}
        />
        <DataTable
          caption="Desglose por fuente"
          headers={['Fuente', 'Vistas', 'Clics', 'Reproducciones', 'CTR']}
        >
          {data.sources.map((row) => (
            <tr key={row.code}>
              <th scope="row" className="border-b p-3">
                {row.code}
              </th>
              {[row.views, row.clicks, row.plays, row.ctr].map((v, i) => (
                <td className="border-b p-3" key={i}>
                  {display(v, i === 3 ? ' %' : '')}
                </td>
              ))}
            </tr>
          ))}
        </DataTable>
      </section>
      <section>
        <h2 className="text-xl">20 testimonios con más vistas</h2>
        <p>
          {data.ranking.items.length} de {exact(data.ranking.totalGroups)} ·{' '}
          {data.ranking.truncated
            ? 'ranking limitado a 20'
            : 'ranking completo'}
          . Sólo identificación y enlace autorizado.
        </p>
        <Button
          variant="outline"
          disabled={disabled}
          onClick={() => saveCsv(breakdownCsv(data, 'ranking'))}
        >
          Ranking CSV
        </Button>
        <DataTable
          caption="Ranking de testimonios"
          headers={[
            'ID de testimonio',
            'Vistas',
            'Clics',
            'Reproducciones',
            'CTR',
          ]}
        >
          {data.ranking.items.map((row) => (
            <tr key={row.testimonialId}>
              <th scope="row" className="border-b p-3">
                <DetailLink
                  href={testimonialLocation(1, {}, row.testimonialId)}
                >
                  {row.testimonialId}
                </DetailLink>
              </th>
              {[row.views, row.clicks, row.plays, row.ctr].map((v, i) => (
                <td className="border-b p-3" key={i}>
                  {display(v, i === 3 ? ' %' : '')}
                </td>
              ))}
            </tr>
          ))}
        </DataTable>
      </section>
    </div>
  );
}
