'use client';
import { useCallback, useId, useState, type FormEvent } from 'react';
import type { SessionFetch } from '@/lib/api/validated-response';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getFilterOptions } from '../unified-api';
import {
  emptyScope,
  scopeSchema,
  states,
  sources,
  type Scope,
} from '../unified-schemas';
import { useBiResource } from '../use-bi-resource';
import { BiFailure, BiPagination, selectClass } from './shared';
import { rangeError, initialRange } from '../query';
import { statusNames } from '../format';
export function DimensionPicker({
  fetchApi,
  dimension,
  value,
  onChange,
  range,
  disabled = false,
}: {
  fetchApi: SessionFetch;
  dimension: 'category' | 'tag';
  value: string[];
  onChange: (value: string[]) => void;
  range: { from: string; to: string };
  disabled?: boolean;
}) {
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const id = useId();
  const today = new Date().toISOString().slice(0, 10);
  const to = range.to < today ? range.to : today;
  const from = initialRange(new Date(`${to}T00:00:00Z`)).from;
  const load = useCallback(
    (signal: AbortSignal) =>
      getFilterOptions(
        fetchApi,
        new URLSearchParams({
          from,
          to,
          dimension,
          q: search,
          page: String(page),
        }),
        signal,
      ),
    [fetchApi, from, to, dimension, search, page],
  );
  const resource = useBiResource(load, !disabled);
  const label = dimension === 'category' ? 'Categorías' : 'Etiquetas';
  function toggle(id: string) {
    onChange(
      value.includes(id) ? value.filter((v) => v !== id) : [...value, id],
    );
  }
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-3 border p-3">
      <legend>{label} (cualquiera de las seleccionadas)</legend>
      <label className="block text-sm">
        Buscar {label.toLowerCase()}
        <Input
          value={q}
          maxLength={120}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setSearch(q);
          setPage(1);
        }}
      >
        Buscar {label.toLowerCase()}
      </Button>
      {Boolean(resource.error) && (
        <BiFailure error={resource.error} onRetry={resource.reload} />
      )}
      {resource.data?.meta.availability === 'TAGS_NOT_OBSERVED' && (
        <p role="status">
          Etiquetas no observadas; el histórico está incompleto.
        </p>
      )}
      <label className="block text-sm">
        <input
          type="checkbox"
          checked={value.includes('none')}
          onChange={() => toggle('none')}
        />{' '}
        Sin {dimension === 'category' ? 'categoría' : 'etiqueta'}
      </label>
      {resource.data?.items
        .filter((o) => o.id !== 'none')
        .map((option) => (
          <label className="block break-words text-sm" key={option.id}>
            <input
              type="checkbox"
              checked={value.includes(option.id)}
              onChange={() => toggle(option.id)}
              disabled={!value.includes(option.id) && value.length >= 20}
            />{' '}
            {option.name}
          </label>
        ))}
      <p id={id} className="break-words text-xs">
        {value.length} seleccionadas · máximo 20. Selecciones guardadas:{' '}
        {value.join(', ') || 'ninguna'}.
      </p>
      {value.length > 0 && (
        <Button variant="outline" type="button" onClick={() => onChange([])}>
          Limpiar {label.toLowerCase()}
        </Button>
      )}
      {resource.data && (
        <BiPagination
          meta={resource.data.meta}
          onChange={setPage}
          label={`opciones de ${label.toLowerCase()}`}
        />
      )}
    </fieldset>
  );
}
export function ScopeFields({
  value,
  onChange,
  fetchApi,
  range,
  disabled = false,
}: {
  value: Scope;
  onChange: (v: Scope) => void;
  fetchApi: SessionFetch;
  range: { from: string; to: string };
  disabled?: boolean;
}) {
  function change(key: 'status' | 'source', id: string) {
    const list = value[key];
    onChange({
      ...value,
      [key]: list.includes(id as never)
        ? list.filter((v) => v !== id)
        : [...list, id],
    });
  }
  return (
    <fieldset disabled={disabled} className="my-4 space-y-4">
      <legend className="font-medium">
        Alcance de testimonios y engagement
      </legend>
      <div className="grid gap-4 lg:grid-cols-2">
        <DimensionPicker
          fetchApi={fetchApi}
          dimension="category"
          value={value.categoryId}
          onChange={(categoryId) => onChange({ ...value, categoryId })}
          range={range}
          disabled={disabled}
        />
        <DimensionPicker
          fetchApi={fetchApi}
          dimension="tag"
          value={value.tagId}
          onChange={(tagId) => onChange({ ...value, tagId })}
          range={range}
          disabled={disabled}
        />
      </div>
      <fieldset className="flex flex-wrap gap-4">
        <legend>Estados</legend>
        {states.map((state) => (
          <label key={state}>
            <input
              type="checkbox"
              checked={value.status.includes(state)}
              onChange={() => change('status', state)}
            />{' '}
            {statusNames[state] ?? state}
          </label>
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap gap-4">
        <legend>Fuentes (sólo engagement)</legend>
        {sources.map((source) => (
          <label key={source}>
            <input
              type="checkbox"
              checked={value.source.includes(source)}
              onChange={() => change('source', source)}
            />{' '}
            {source}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-4">
        {(['ratingMin', 'ratingMax'] as const).map((key) => (
          <label key={key}>
            {key === 'ratingMin' ? 'Rating mínimo' : 'Rating máximo'}
            <select
              className={selectClass}
              aria-label={
                key === 'ratingMin' ? 'Rating mínimo' : 'Rating máximo'
              }
              value={value[key] ?? ''}
              onChange={(e) => {
                const next = { ...value };
                if (e.target.value) next[key] = Number(e.target.value);
                else delete next[key];
                onChange(next);
              }}
            >
              <option value="">Todos</option>
              {[1, 2, 3, 4, 5].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        OR dentro de cada selección; AND entre dimensiones. Etiquetas significa
        cualquiera de las seleccionadas.
      </p>
    </fieldset>
  );
}
export default function AnalyticalFilters({
  fetchApi,
  range,
  scope,
  onApply,
}: {
  fetchApi: SessionFetch;
  range: { from: string; to: string };
  scope: Scope;
  onApply: (range: { from: string; to: string }, scope: Scope) => void;
}) {
  const [dates, setDates] = useState(range);
  const [draft, setDraft] = useState(scope);
  const [error, setError] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const issue = rangeError(dates);
    const valid = scopeSchema.safeParse(draft);
    setError(issue ?? (!valid.success ? 'Revisá el alcance y el rating.' : ''));
    if (!issue && valid.success) onApply(dates, valid.data);
  }
  return (
    <section className="my-5">
      <details className="border p-4">
        <summary className="cursor-pointer font-medium">
          Filtros · {range.from} a {range.to} UTC
        </summary>
        <form onSubmit={submit} aria-label="Filtros de BI">
          <div className="mt-4 flex flex-wrap gap-4">
            {(['from', 'to'] as const).map((key) => (
              <label key={key}>
                {key === 'from' ? 'Desde (UTC)' : 'Hasta (UTC)'}
                <Input
                  required
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={dates[key]}
                  onChange={(e) =>
                    setDates({ ...dates, [key]: e.target.value })
                  }
                />
              </label>
            ))}
          </div>
          <ScopeFields
            value={draft}
            onChange={setDraft}
            fetchApi={fetchApi}
            range={dates}
          />
          <div className="flex flex-wrap gap-3">
            <Button type="submit">Aplicar filtros</Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => onApply(initialRange(), emptyScope())}
            >
              Restablecer filtros
            </Button>
          </div>
          {error && <p role="alert">{error}</p>}
        </form>
      </details>
      <ul
        aria-label="Filtros activos"
        className="mt-3 flex flex-wrap gap-2 text-sm"
      >
        <li className="border px-2 py-1">
          {range.from} → {range.to} UTC
        </li>
        {Object.entries(scope).flatMap(([key, value]) =>
          (Array.isArray(value)
            ? value
            : value === undefined
              ? []
              : [String(value)]
          ).map((v) => (
            <li
              className="max-w-full break-words border px-2 py-1"
              key={`${key}:${v}`}
            >
              {key}: {v}{' '}
              <button
                type="button"
                aria-label={`Quitar filtro ${key} ${v}`}
                onClick={() => {
                  const next = { ...scope };
                  if (key === 'ratingMin' || key === 'ratingMax')
                    delete next[key];
                  else if (
                    key === 'categoryId' ||
                    key === 'tagId' ||
                    key === 'status' ||
                    key === 'source'
                  )
                    Object.assign(next, {
                      [key]: scope[key].filter((x) => x !== v),
                    });
                  onApply(range, next);
                }}
              >
                ×
              </button>
            </li>
          )),
        )}
      </ul>
    </section>
  );
}
