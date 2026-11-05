'use client';
import { useCallback, useState, type FormEvent } from 'react';
import { z } from 'zod';
import type { SessionFetch } from '@/lib/api/validated-response';
import { listAssignees } from '../unified-api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  decimal,
  emptyScope,
  type Catalog,
  type Scope,
  type Kpi,
  type Objective,
  type KeyResult,
  scopeSchema,
} from '../unified-schemas';
import { initialRange, daySchema } from '../query';
import { ScopeFields } from './analytical-filters';
import { selectClass, BiFailure, BiPagination } from './shared';
import { useBiResource } from '../use-bi-resource';
export function OwnerField({
  fetchApi,
  value,
  onChange,
}: {
  fetchApi: SessionFetch;
  value: string;
  onChange: (id: string) => void;
}) {
  const [page, setPage] = useState(1);
  const load = useCallback(
    async () => await listAssignees(fetchApi, page),
    [fetchApi, page],
  );
  const resource = useBiResource(load);
  return (
    <fieldset className="space-y-2 border p-3">
      <legend>Responsable</legend>
      <label className="block">
        ID del responsable
        <Input
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="UUID de usuario de la empresa"
        />
      </label>
      {Boolean(resource.error) && (
        <BiFailure error={resource.error} onRetry={resource.reload} />
      )}
      <label className="block">
        Elegir usuario activo de esta página
        <select
          className={selectClass}
          aria-label="Elegir usuario activo de esta página"
          value=""
          onChange={(e) => {
            if (e.target.value) onChange(e.target.value);
          }}
        >
          <option value="">Seleccionar…</option>
          {resource.data?.items.map((u) => (
            <option value={u.id} key={u.id}>
              {u.email}
            </option>
          ))}
        </select>
      </label>
      {resource.data && (
        <BiPagination
          meta={resource.data.meta}
          onChange={setPage}
          label="responsables"
        />
      )}
    </fieldset>
  );
}
function quarter() {
  const now = new Date(),
    year = now.getUTCFullYear(),
    month = Math.floor(now.getUTCMonth() / 3) * 3;
  const from = new Date(Date.UTC(year, month, 1)),
    to = new Date(Date.UTC(year, month + 3, 0));
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}
export function DefinitionForm({
  fetchApi,
  catalog,
  mode,
  initial,
  period,
  frozen = false,
  busy,
  onSave,
  onCancel,
}: {
  fetchApi: SessionFetch;
  catalog: Catalog | undefined;
  mode: 'kpi' | 'objective' | 'result';
  initial?: Kpi | Objective | KeyResult;
  period?: { from: string; to: string };
  frozen?: boolean;
  busy: boolean;
  onSave: (body: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? ''),
    [ownerId, setOwner] = useState(initial?.ownerId ?? '');
  const [dates, setDates] = useState(
    initial && 'from' in initial
      ? { from: initial.from, to: initial.to }
      : (period ?? initialRange()),
  );
  const [description, setDescription] = useState(
    initial && 'description' in initial ? initial.description : '',
  );
  const [kind, setKind] = useState<'manual' | 'automatic'>(
    initial && 'kind' in initial ? initial.kind : 'automatic',
  );
  const [metric, setMetric] = useState(
    initial && 'metricId' in initial ? initial.metricId : 'inventory_total',
  );
  const [unit, setUnit] = useState<'count' | 'percentage' | 'number'>(
    initial && 'unit' in initial ? initial.unit : 'count',
  );
  const [baseline, setBaseline] = useState(
      initial && 'baseline' in initial ? initial.baseline : '',
    ),
    [target, setTarget] = useState(
      initial && 'target' in initial ? initial.target : '',
    );
  const [scope, setScope] = useState<Scope>(
    initial && 'filters' in initial ? initial.filters : emptyScope(),
  );
  const [error, setError] = useState('');
  const automatic =
    mode === 'kpi' || (mode === 'result' && kind === 'automatic');
  function submit(event: FormEvent) {
    event.preventDefault();
    const days = (Date.parse(dates.to) - Date.parse(dates.from)) / 86400000 + 1;
    if (
      !title.trim() ||
      !z.uuid().safeParse(ownerId).success ||
      !daySchema.safeParse(dates.from).success ||
      !daySchema.safeParse(dates.to).success ||
      days < 1 ||
      days > 366
    ) {
      setError(
        'Revisá título, responsable UUID y período de 1 a 366 días UTC.',
      );
      return;
    }
    if (
      mode !== 'objective' &&
      (!decimal.safeParse(baseline).success ||
        !decimal.safeParse(target).success)
    ) {
      setError(
        'Ingresá base y meta exactas, sin exponente: hasta 28 enteros y 12 decimales.',
      );
      return;
    }
    if (automatic && !scopeSchema.safeParse(scope).success) {
      setError('Revisá los filtros del alcance.');
      return;
    }
    const selected = catalog?.metrics.find((m) => m.id === metric);
    if (
      automatic &&
      scope.source.length &&
      selected &&
      !selected.dimensions.includes('source')
    ) {
      setError('La fuente sólo puede guardarse en métricas de engagement.');
      return;
    }
    const body: Record<string, unknown> = { title: title.trim(), ownerId };
    if (mode !== 'result') Object.assign(body, dates);
    if (mode === 'objective') body.description = description;
    else {
      Object.assign(body, { baseline, target });
      if (mode === 'result') body.kind = kind;
      if (automatic)
        Object.assign(body, {
          metricId: metric,
          catalogVersion: 'bi_metrics_v1',
          filters: scope,
        });
      else body.unit = unit;
    }
    setError('');
    onSave(body);
  }
  return (
    <form
      aria-label={initial ? 'Editar definición' : 'Crear definición'}
      onSubmit={submit}
      className="my-5 space-y-4 border p-5"
    >
      <fieldset disabled={busy} className="space-y-4">
        <legend className="text-lg font-medium">
          {initial ? 'Editar definición' : 'Nueva definición'}
        </legend>
        <label className="block">
          Título
          <Input
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <OwnerField fetchApi={fetchApi} value={ownerId} onChange={setOwner} />
        {mode === 'objective' && (
          <label className="block">
            Descripción
            <textarea
              className={selectClass + ' h-24'}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
        )}
        <fieldset disabled={frozen} className="space-y-4">
          <legend>
            {frozen
              ? 'Período, base, meta y alcance fijados al activar'
              : 'Período y alcance guardados'}
          </legend>
          {mode !== 'result' && (
            <>
              <div className="flex flex-wrap gap-4">
                {(['from', 'to'] as const).map((key) => (
                  <label key={key}>
                    {key === 'from'
                      ? 'Inicio del objetivo (UTC)'
                      : 'Fin del objetivo (UTC)'}
                    <Input
                      required
                      type="date"
                      value={dates[key]}
                      onChange={(e) =>
                        setDates({ ...dates, [key]: e.target.value })
                      }
                    />
                  </label>
                ))}
              </div>
              <Button
                variant="outline"
                type="button"
                onClick={() => setDates(quarter())}
              >
                Usar trimestre actual
              </Button>
            </>
          )}
          {mode === 'result' && (
            <label className="block">
              Tipo de resultado
              <select
                className={selectClass}
                aria-label="Tipo de resultado"
                value={kind}
                onChange={(e) => setKind(e.target.value as typeof kind)}
              >
                <option value="automatic">Automático (warehouse)</option>
                <option value="manual">Manual</option>
              </select>
            </label>
          )}
          {mode !== 'objective' && (
            <>
              <div className="flex flex-wrap gap-4">
                <label>
                  Valor inicial
                  <Input
                    required
                    inputMode="decimal"
                    value={baseline}
                    onChange={(e) => setBaseline(e.target.value)}
                  />
                </label>
                <label>
                  Meta numérica
                  <Input
                    required
                    inputMode="decimal"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                  />
                </label>
              </div>
              <p className="text-sm">
                Usá punto decimal. Se admiten metas crecientes o decrecientes;
                la meta debe diferir de la base.
              </p>
              {automatic ? (
                <>
                  <label className="block">
                    Métrica del catálogo
                    <select
                      className={selectClass}
                      aria-label="Métrica del catálogo"
                      value={metric}
                      onChange={(e) =>
                        setMetric(e.target.value as typeof metric)
                      }
                    >
                      {catalog?.metrics.map((m) => (
                        <option value={m.id} key={m.id}>
                          {m.name} ({m.unit})
                        </option>
                      ))}
                      {!catalog && (
                        <option value={metric}>
                          {metric} · catálogo no disponible
                        </option>
                      )}
                    </select>
                  </label>
                  {catalog?.metrics.find((m) => m.id === metric) && (
                    <p className="text-sm">
                      {
                        catalog.metrics.find((m) => m.id === metric)
                          ?.interpretation
                      }
                    </p>
                  )}
                  <ScopeFields
                    fetchApi={fetchApi}
                    range={dates}
                    value={scope}
                    onChange={setScope}
                    disabled={frozen}
                  />
                </>
              ) : (
                <label className="block">
                  Unidad manual
                  <select
                    className={selectClass}
                    aria-label="Unidad manual"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as typeof unit)}
                  >
                    <option value="count">Cantidad</option>
                    <option value="percentage">Porcentaje</option>
                    <option value="number">Número</option>
                  </select>
                </label>
              )}
            </>
          )}
        </fieldset>
        <p className="text-sm">
          Los filtros de la pantalla no cambian este alcance. Activar fija
          período, base, meta y composición de resultados.
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <Button type="submit">
            {busy ? 'Guardando…' : 'Guardar definición'}
          </Button>
          <Button variant="outline" type="button" onClick={onCancel}>
            Cancelar edición
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
