'use client';
import { useCallback, useState, type FormEvent } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { z } from 'zod';
import type { SessionFetch } from '@/lib/api/validated-response';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getActivity } from '../unified-api';
import { useBiResource } from '../use-bi-resource';
import {
  BiFailure,
  BiPagination,
  Loading,
  DetailLink,
} from '../components/shared';
import { DataTable } from '../components/unified-shared';
import { initialRange, rangeError, biHref } from '../query';
import { sources } from '../unified-schemas';
import { timestamp } from '../format';
import { testimonialLocation } from '@/features/testimonials/query';
import { csvArtifact, saveCsv } from '../unified-csv';
const events = ['view', 'click', 'play'] as const;
const labels = { view: 'Visualización', click: 'Clic', play: 'Reproducción' };
function parse(params: URLSearchParams) {
  const range = {
    from: params.get('activityFrom') ?? initialRange().from,
    to: params.get('activityTo') ?? initialRange().to,
  };
  const parsed = z
    .object({
      eventType: z.array(z.enum(events)).max(3),
      source: z.array(z.enum(sources)).max(5),
      page: z.coerce.number().int().min(1).max(10000),
    })
    .safeParse({
      eventType: params.getAll('eventType'),
      source: params.getAll('activitySource'),
      page: params.get('activityPage') ?? 1,
    });
  return rangeError(range) || !parsed.success
    ? null
    : { ...range, ...parsed.data };
}
export default function ActivityView({
  fetchApi,
  refreshKey,
}: {
  fetchApi: SessionFetch;
  refreshKey: number;
}) {
  const params = useSearchParams(),
    router = useRouter(),
    input = parse(new URLSearchParams(params.toString()));
  if (!input)
    return (
      <p role="alert">
        Los filtros de actividad no son válidos.{' '}
        <DetailLink href="/admin/business-intelligence?view=activity">
          Restablecer actividad
        </DetailLink>
      </p>
    );
  return (
    <ActivityContent
      key={JSON.stringify(input)}
      fetchApi={fetchApi}
      input={input}
      refreshKey={refreshKey}
      navigate={(changes) =>
        router.push(biHref(new URLSearchParams(params.toString()), changes), {
          scroll: false,
        })
      }
    />
  );
}
function ActivityContent({
  fetchApi,
  input,
  refreshKey,
  navigate,
}: {
  fetchApi: SessionFetch;
  input: {
    from: string;
    to: string;
    page: number;
    eventType: ('view' | 'click' | 'play')[];
    source: (typeof sources)[number][];
  };
  refreshKey: number;
  navigate: (changes: Record<string, string | string[] | null>) => void;
}) {
  const [draft, setDraft] = useState(input),
    [error, setError] = useState('');
  const encoded = new URLSearchParams({
    from: input.from,
    to: input.to,
    page: String(input.page),
  });
  input.eventType.forEach((v) => encoded.append('eventType', v));
  input.source.forEach((v) => encoded.append('source', v));
  const query = encoded.toString();
  const load = useCallback(
    (signal: AbortSignal) =>
      getActivity(fetchApi, new URLSearchParams(query), signal),
    [fetchApi, query],
  );
  const resource = useBiResource(load, true, null, refreshKey);
  function apply(e: FormEvent) {
    e.preventDefault();
    const issue = rangeError(draft);
    setError(issue ?? '');
    if (!issue)
      navigate({
        activityFrom: draft.from,
        activityTo: draft.to,
        eventType: draft.eventType,
        activitySource: draft.source,
        activityPage: '1',
      });
  }
  return (
    <section className="mt-6 space-y-4">
      <h2 className="text-xl">Actividad reciente</h2>
      <p>
        Consulta operativa de eventos, independiente del warehouse. Fechas UTC;
        20 filas por página y actualización manual. Son eventos, no personas
        únicas ni conversiones.
      </p>
      <form
        onSubmit={apply}
        aria-label="Filtros de actividad"
        className="space-y-4 border p-4"
      >
        <div className="flex flex-wrap gap-4">
          {(['from', 'to'] as const).map((k) => (
            <label key={k}>
              {k === 'from' ? 'Actividad desde (UTC)' : 'Actividad hasta (UTC)'}
              <Input
                required
                type="date"
                value={draft[k]}
                onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <fieldset className="flex flex-wrap gap-4">
          <legend>Tipo de evento</legend>
          {events.map((type) => (
            <label key={type}>
              <input
                type="checkbox"
                checked={draft.eventType.includes(type)}
                onChange={() =>
                  setDraft({
                    ...draft,
                    eventType: draft.eventType.includes(type)
                      ? draft.eventType.filter((v) => v !== type)
                      : [...draft.eventType, type],
                  })
                }
              />{' '}
              {labels[type]}
            </label>
          ))}
        </fieldset>
        <fieldset className="flex flex-wrap gap-4">
          <legend>Fuente de actividad</legend>
          {sources.map((source) => (
            <label key={source}>
              <input
                type="checkbox"
                checked={draft.source.includes(source)}
                onChange={() =>
                  setDraft({
                    ...draft,
                    source: draft.source.includes(source)
                      ? draft.source.filter((v) => v !== source)
                      : [...draft.source, source],
                  })
                }
              />{' '}
              {source}
            </label>
          ))}
        </fieldset>
        <Button type="submit">Aplicar filtros de actividad</Button>{' '}
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            navigate({
              activityFrom: null,
              activityTo: null,
              eventType: null,
              activitySource: null,
              activityPage: null,
            })
          }
        >
          Restablecer actividad
        </Button>
        {error && <p role="alert">{error}</p>}
      </form>
      {Boolean(resource.error) && (
        <BiFailure
          error={resource.error}
          onRetry={resource.reload}
          retained={Boolean(resource.data)}
        />
      )}
      {!resource.data && !resource.error && <Loading />}
      {resource.data && (
        <>
          <p>
            Filtros activos: {input.from} → {input.to} UTC · tipos{' '}
            {input.eventType.join(', ') || 'todos'} · fuentes{' '}
            {input.source.join(', ') || 'todas'}. Observado:{' '}
            {timestamp(resource.data.meta.observedAt)}.
          </p>
          <Button
            variant="outline"
            disabled={Boolean(resource.error) || resource.refreshing}
            onClick={() => {
              const data = resource.data!;
              saveCsv(
                csvArtifact(
                  `bi-actividad_${input.from}_${input.to}`,
                  [
                    'desde_utc',
                    'hasta_utc',
                    'tipos',
                    'fuentes',
                    'pagina',
                    'total',
                    'observado_utc',
                    'origen',
                    'evento_id',
                    'tipo',
                    'fuente',
                    'testimonio_id',
                    'autor',
                    'extracto',
                    'fecha_utc',
                  ],
                  data.items.map((row) => [
                    input.from,
                    input.to,
                    input.eventType.join('|'),
                    input.source.join('|'),
                    data.meta.page,
                    data.meta.total,
                    data.meta.observedAt,
                    'operational',
                    row.id,
                    row.eventType,
                    row.source,
                    row.testimonial.id,
                    row.testimonial.authorName,
                    row.testimonial.excerpt,
                    row.createdAt,
                  ]),
                ),
              );
            }}
          >
            Actividad visible CSV
          </Button>
          {resource.data.items.length === 0 ? (
            <p>No hay eventos para estos filtros.</p>
          ) : (
            <DataTable
              caption="Eventos recientes del espacio"
              headers={[
                'ID de evento',
                'Interacción',
                'Fuente',
                'Testimonio',
                'Fecha UTC',
              ]}
            >
              {resource.data.items.map((row) => (
                <tr key={row.id}>
                  <th scope="row" className="border-b p-3">
                    {row.id}
                  </th>
                  <td className="border-b p-3">{labels[row.eventType]}</td>
                  <td className="border-b p-3">{row.source}</td>
                  <td className="max-w-sm break-words border-b p-3">
                    <DetailLink
                      href={testimonialLocation(1, {}, row.testimonial.id)}
                    >
                      {row.testimonial.authorName}
                    </DetailLink>
                    <p className="mt-2">{row.testimonial.excerpt}</p>
                  </td>
                  <td className="whitespace-nowrap border-b p-3">
                    {timestamp(row.createdAt)}
                  </td>
                </tr>
              ))}
            </DataTable>
          )}
          <BiPagination
            meta={resource.data.meta}
            onChange={(page) => navigate({ activityPage: String(page) })}
            label="actividad"
          />
        </>
      )}
    </section>
  );
}
