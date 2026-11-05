'use client';
import { useCallback, useState, type FormEvent } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import type { SessionFetch } from '@/lib/api/validated-response';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  getCatalog,
  listKpis,
  listObjectives,
  getKpi,
  getObjective,
  getProgress,
  type GoalKind,
  type GoalCommand,
} from '../unified-api';
import type { Kpi, Objective, KeyResult, Catalog } from '../unified-schemas';
import { useBiResource } from '../use-bi-resource';
import { useGoalCommand } from '../use-goal-command';
import { biHref } from '../query';
import {
  BiFailure,
  BiPagination,
  Loading,
  selectClass,
} from '../components/shared';
import { DataTable, ProvenanceNote } from '../components/unified-shared';
import { DefinitionForm } from '../components/goal-form';
import { exact, display, lifecycleNames, metricNames } from '../unified-format';
import { timestamp } from '../format';
export default function GoalsView({
  fetchApi,
  isAdmin,
  userId,
  refreshKey,
}: {
  fetchApi: SessionFetch;
  isAdmin: boolean;
  userId: string;
  refreshKey: number;
}) {
  const params = useSearchParams(),
    router = useRouter();
  const raw = params.toString();
  const id = params.get('goal'),
    kind: GoalKind = params.get('goalKind') === 'kpis' ? 'kpis' : 'objectives';
  const [completed, setCompleted] = useState(0);
  const [revision, setRevision] = useState(0),
    [creating, setCreating] = useState<'kpi' | 'objective' | null>(null),
    [notice, setNotice] = useState('');
  const catalogLoad = useCallback(
    async (signal: AbortSignal) => (await getCatalog(fetchApi, signal)).data,
    [fetchApi],
  );
  const catalog = useBiResource(catalogLoad);
  const navigate = (changes: Record<string, string | null>) =>
    router.push(biHref(new URLSearchParams(raw), changes), { scroll: false });
  const command = useGoalCommand(
    fetchApi,
    () => {
      setCompleted((v) => v + 1);
      setCreating(null);
      setNotice('Cambio confirmado por el servidor.');
      setRevision((v) => v + 1);
    },
    () => setRevision((v) => v + 1),
  );
  const blocked = command.busy || command.uncertain;
  return (
    <section className="my-6 space-y-5">
      <h2 className="text-xl">KPIs y OKRs</h2>
      <p>
        Alcances guardados independientes de los filtros del resumen.
        Administradores gestionan definiciones; editores registran avances
        manuales asignados. Las mediciones automáticas provienen del warehouse.
      </p>
      {notice && <p role="status">{notice}</p>}
      {Boolean(command.error) && (
        <div role="alert" className="space-y-3 border p-4">
          <BiFailure
            error={command.error}
            onRetry={() => setRevision((v) => v + 1)}
          />
          {command.uncertain && (
            <>
              <p>
                La escritura puede haberse confirmado. Se conserva el contenido
                original para recuperarla sin duplicados. En una edición con
                conflicto, releé y revisá la versión antes de guardar.
              </p>
              <Button disabled={command.busy} onClick={command.repeat}>
                Reintentar la misma operación
              </Button>
            </>
          )}
        </div>
      )}
      {Boolean(catalog.error) && (
        <BiFailure error={catalog.error} onRetry={catalog.reload} />
      )}
      {id ? (
        <>
          <Button
            variant="outline"
            disabled={blocked}
            onClick={() => navigate({ goal: null })}
          >
            Volver a KPIs y objetivos
          </Button>
          <GoalDetail
            key={`${kind}:${id}:${completed}`}
            fetchApi={fetchApi}
            id={id}
            kind={kind}
            isAdmin={isAdmin}
            userId={userId}
            refreshKey={refreshKey + revision}
            catalog={catalog.data}
            busy={blocked}
            execute={(cmd) => {
              setNotice('');
              void command.execute(cmd);
            }}
          />
        </>
      ) : (
        <>
          {isAdmin && (
            <div className="flex flex-wrap gap-3">
              <Button disabled={blocked} onClick={() => setCreating('kpi')}>
                Crear KPI
              </Button>
              <Button
                disabled={blocked}
                onClick={() => setCreating('objective')}
              >
                Crear objetivo
              </Button>
            </div>
          )}
          {creating && (
            <DefinitionForm
              key={creating}
              mode={creating}
              fetchApi={fetchApi}
              catalog={catalog.data}
              busy={blocked}
              onCancel={() => setCreating(null)}
              onSave={(body) =>
                void command.execute({
                  path: creating === 'kpi' ? '/bi/kpis' : '/bi/objectives',
                  method: 'POST',
                  body,
                  receipt: 'goal',
                })
              }
            />
          )}
          <GoalList
            kind="kpis"
            fetchApi={fetchApi}
            refreshKey={refreshKey + revision}
            onSelect={(id) => navigate({ goal: id, goalKind: 'kpis' })}
          />
          <GoalList
            kind="objectives"
            fetchApi={fetchApi}
            refreshKey={refreshKey + revision}
            onSelect={(id) => navigate({ goal: id, goalKind: 'objectives' })}
          />
        </>
      )}
    </section>
  );
}
function GoalList({
  kind,
  fetchApi,
  refreshKey,
  onSelect,
}: {
  kind: GoalKind;
  fetchApi: SessionFetch;
  refreshKey: number;
  onSelect: (id: string) => void;
}) {
  const [page, setPage] = useState(1),
    [state, setState] = useState('');
  const load = useCallback(
    async (signal: AbortSignal) => {
      const params = new URLSearchParams({ page: String(page) });
      if (state) params.set('state', state);
      if (kind === 'kpis') return listKpis(fetchApi, params, signal);
      return listObjectives(fetchApi, params, signal);
    },
    [fetchApi, kind, page, state],
  );
  const resource = useBiResource(load, true, null, refreshKey);
  return (
    <section className="min-w-0 space-y-4">
      <h3 className="text-lg font-medium">
        {kind === 'kpis' ? 'Metas KPI' : 'Objetivos y resultados clave'}
      </h3>
      <label>
        Estado de {kind === 'kpis' ? 'KPIs' : 'objetivos'}
        <select
          className={selectClass}
          value={state}
          onChange={(e) => {
            setState(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Todos</option>
          {Object.entries(lifecycleNames).map(([key, text]) => (
            <option value={key} key={key}>
              {text}
            </option>
          ))}
        </select>
      </label>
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
          {resource.data.items.length === 0 && (
            <p>No hay definiciones para este estado.</p>
          )}
          <DataTable
            caption={kind === 'kpis' ? 'Metas KPI' : 'Objetivos'}
            headers={[
              'Título',
              'Estado',
              'Responsable',
              'Período UTC',
              'Progreso',
              'Acción',
            ]}
          >
            {resource.data.items.map((goal) => (
              <tr key={goal.id}>
                <th scope="row" className="break-words border-b p-3">
                  {goal.title}
                </th>
                <td className="border-b p-3">{lifecycleNames[goal.state]}</td>
                <td className="break-all border-b p-3">{goal.ownerId}</td>
                <td className="border-b p-3">
                  {goal.from} → {goal.to}
                </td>
                <td className="border-b p-3">
                  {exact(
                    'evaluation' in goal
                      ? goal.evaluation.rawProgress
                      : goal.progress,
                  )}{' '}
                  %
                </td>
                <td className="border-b p-3">
                  <Button variant="outline" onClick={() => onSelect(goal.id)}>
                    Abrir {goal.title}
                  </Button>
                </td>
              </tr>
            ))}
          </DataTable>
          <BiPagination
            meta={resource.data.meta}
            onChange={setPage}
            label={kind}
          />
        </>
      )}
    </section>
  );
}
function GoalDetail({
  fetchApi,
  id,
  kind,
  isAdmin,
  userId,
  refreshKey,
  catalog,
  busy,
  execute,
}: {
  fetchApi: SessionFetch;
  id: string;
  kind: GoalKind;
  isAdmin: boolean;
  userId: string;
  refreshKey: number;
  catalog: Catalog | undefined;
  busy: boolean;
  execute: (cmd: GoalCommand) => void;
}) {
  const load = useCallback(
    async (signal: AbortSignal) =>
      kind === 'kpis'
        ? (await getKpi(fetchApi, id, signal)).data
        : (await getObjective(fetchApi, id, signal)).data,
    [fetchApi, id, kind],
  );
  const resource = useBiResource(load, true, null, refreshKey);
  const [editing, setEditing] = useState(false),
    [adding, setAdding] = useState(false),
    [transition, setTransition] = useState<
      'activate' | 'close' | 'archive' | null
    >(null);
  const goal = resource.data;
  const disabled = busy || resource.refreshing || Boolean(resource.error);
  const mutable = goal && (goal.state === 'draft' || goal.state === 'active');
  return (
    <div className="space-y-5">
      {Boolean(resource.error) && (
        <BiFailure
          error={resource.error}
          onRetry={resource.reload}
          retained={Boolean(goal)}
        />
      )}
      {!goal && !resource.error && <Loading />}
      {goal && (
        <>
          <h3 className="break-words text-2xl">{goal.title}</h3>
          <p>
            {lifecycleNames[goal.state]} · versión {goal.version} · responsable{' '}
            {goal.ownerId}
          </p>
          <p>
            Período UTC: {goal.from} a {goal.to}
            {goal.to < new Date().toISOString().slice(0, 10) &&
            goal.state === 'active'
              ? ' · Vencido; requiere cierre explícito'
              : ''}
            .
          </p>
          {'description' in goal && <p>{goal.description}</p>}
          {'evaluation' in goal ? (
            <>
              <p>
                Métrica: {metricNames[goal.metricId]}. Base{' '}
                {exact(goal.baseline)} → meta {exact(goal.target)}.
              </p>
              <Evaluation value={goal.evaluation} />
              <details>
                <summary>Alcance guardado</summary>
                <p className="break-words">{JSON.stringify(goal.filters)}</p>
              </details>
            </>
          ) : (
            <p>
              Progreso del objetivo:{' '}
              {goal.progress === null
                ? 'No disponible'
                : exact(goal.progress) + ' %'}
              . Promedio de igual peso; si falta un resultado no hay avance
              global.
            </p>
          )}
          {isAdmin && mutable && (
            <div className="flex flex-wrap gap-3">
              <Button disabled={disabled} onClick={() => setEditing(true)}>
                Editar definición
              </Button>
              {goal.state === 'draft' && (
                <Button
                  disabled={
                    disabled ||
                    ('keyResults' in goal && goal.keyResults.length === 0)
                  }
                  onClick={() => setTransition('activate')}
                >
                  Activar
                </Button>
              )}
              {goal.state === 'active' && (
                <Button
                  disabled={disabled}
                  onClick={() => setTransition('close')}
                >
                  Cerrar y conservar evaluación
                </Button>
              )}
            </div>
          )}
          {isAdmin && goal.state !== 'archived' && (
            <Button
              variant="outline"
              disabled={disabled}
              onClick={() => setTransition('archive')}
            >
              Archivar
            </Button>
          )}
          {transition && (
            <section
              role="region"
              aria-label="Confirmar transición"
              className="space-y-3 border p-4"
            >
              <p>
                {transition === 'activate'
                  ? 'Activar fija período, base, meta, alcance y resultados.'
                  : transition === 'close'
                    ? 'El cierre conserva la evaluación actual y su procedencia, incluso si hay datos no disponibles. No se puede reabrir.'
                    : 'Archivar conserva el historial; no elimina los datos.'}
              </p>
              <Button
                disabled={disabled}
                onClick={() => {
                  execute({
                    path: `/bi/${kind}/${id}/transitions`,
                    method: 'POST',
                    body: { expectedVersion: goal.version, action: transition },
                    receipt: 'goal',
                  });
                  setTransition(null);
                  setEditing(false);
                  setAdding(false);
                }}
              >
                Confirmar{' '}
                {transition === 'activate'
                  ? 'activación'
                  : transition === 'close'
                    ? 'cierre'
                    : 'archivo'}
              </Button>{' '}
              <Button
                variant="outline"
                disabled={disabled}
                onClick={() => setTransition(null)}
              >
                Cancelar transición
              </Button>
            </section>
          )}
          {editing && mutable && (
            <DefinitionForm
              initial={goal}
              mode={'evaluation' in goal ? 'kpi' : 'objective'}
              catalog={catalog}
              fetchApi={fetchApi}
              frozen={goal.state === 'active'}
              busy={disabled}
              onCancel={() => setEditing(false)}
              onSave={(body) =>
                execute({
                  path: `/bi/${kind}/${id}`,
                  method: 'PATCH',
                  body: { expectedVersion: goal.version, definition: body },
                  receipt: 'goal',
                })
              }
            />
          )}
          {'keyResults' in goal && (
            <>
              <h4 className="text-lg">
                Resultados clave ({goal.keyResults.length}/20)
              </h4>
              {isAdmin && goal.state === 'draft' && (
                <Button
                  disabled={disabled || goal.keyResults.length >= 20}
                  onClick={() => setAdding(true)}
                >
                  Agregar resultado clave
                </Button>
              )}
              {adding && goal.state === 'draft' && (
                <DefinitionForm
                  mode="result"
                  catalog={catalog}
                  fetchApi={fetchApi}
                  period={goal}
                  busy={disabled}
                  onCancel={() => setAdding(false)}
                  onSave={(body) =>
                    execute({
                      path: `/bi/objectives/${id}/key-results`,
                      method: 'POST',
                      body: { expectedVersion: goal.version, definition: body },
                      receipt: 'result',
                    })
                  }
                />
              )}
              {goal.keyResults.map((result) => (
                <ResultCard
                  key={result.id}
                  result={result}
                  goal={goal}
                  fetchApi={fetchApi}
                  isAdmin={isAdmin}
                  userId={userId}
                  catalog={catalog}
                  busy={disabled}
                  execute={execute}
                  refreshKey={refreshKey}
                />
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
function Evaluation({ value }: { value: Kpi['evaluation'] }) {
  return (
    <div className="space-y-2">
      <p>
        Actual: {display(value.current)}. Avance real:{' '}
        {value.rawProgress === null
          ? 'No disponible'
          : exact(value.rawProgress) + ' %'}
        .
      </p>
      {value.progress !== null && (
        <>
          <progress
            aria-label="Progreso visual limitado"
            className="w-full"
            max={100}
            value={Number(value.progress)}
          />
          <p className="text-xs">
            Visualización limitada: {exact(value.progress)} %. Evaluado:{' '}
            {timestamp(value.evaluatedAt)}.
          </p>
        </>
      )}
      {value.provenance && <ProvenanceNote value={value.provenance} />}
    </div>
  );
}
function ResultCard({
  result,
  goal,
  fetchApi,
  isAdmin,
  userId,
  catalog,
  busy,
  execute,
  refreshKey,
}: {
  result: KeyResult;
  goal: Objective;
  fetchApi: SessionFetch;
  isAdmin: boolean;
  userId: string;
  catalog: Catalog | undefined;
  busy: boolean;
  execute: (cmd: GoalCommand) => void;
  refreshKey: number;
}) {
  const [edit, setEdit] = useState(false),
    [history, setHistory] = useState(false),
    [value, setValue] = useState(''),
    [effectiveDate, setDate] = useState(''),
    [comment, setComment] = useState('');
  const mutable = goal.state === 'draft' || goal.state === 'active';
  function submit(e: FormEvent) {
    e.preventDefault();
    execute({
      path: `/bi/objectives/${goal.id}/key-results/${result.id}/progress`,
      method: 'POST',
      body: { expectedVersion: result.version, value, effectiveDate, comment },
      receipt: 'progress',
    });
  }
  return (
    <article className="min-w-0 space-y-3 border p-4">
      <h5 className="break-words font-semibold">{result.title}</h5>
      <p>
        {result.kind === 'manual'
          ? `Manual · ${result.unit}`
          : `Automático · ${metricNames[result.metricId]}`}{' '}
        · responsable {result.ownerId} · versión {result.version}
      </p>
      <p>
        Base {exact(result.baseline)} → meta {exact(result.target)}
      </p>
      <Evaluation value={result.evaluation} />
      {result.kind === 'automatic' && (
        <details>
          <summary>Alcance guardado del resultado</summary>
          <p className="break-words">{JSON.stringify(result.filters)}</p>
        </details>
      )}
      {isAdmin && mutable && (
        <Button variant="outline" disabled={busy} onClick={() => setEdit(true)}>
          Editar resultado {result.title}
        </Button>
      )}
      {edit && mutable && (
        <DefinitionForm
          initial={result}
          mode="result"
          catalog={catalog}
          fetchApi={fetchApi}
          period={goal}
          frozen={goal.state === 'active'}
          busy={busy}
          onCancel={() => setEdit(false)}
          onSave={(body) =>
            execute({
              path: `/bi/objectives/${goal.id}/key-results/${result.id}`,
              method: 'PATCH',
              body: {
                expectedVersion: result.version,
                expectedObjectiveVersion: goal.version,
                definition: body,
              },
              receipt: 'result',
            })
          }
        />
      )}
      {result.kind === 'manual' && (
        <>
          <Button variant="outline" onClick={() => setHistory((v) => !v)}>
            {history ? 'Ocultar historial' : 'Ver historial'} de {result.title}
          </Button>
          {history && (
            <ProgressHistory
              fetchApi={fetchApi}
              goalId={goal.id}
              resultId={result.id}
              refreshKey={refreshKey}
            />
          )}
          {goal.state === 'active' &&
            (isAdmin || result.ownerId === userId) && (
              <form
                aria-label={`Registrar avance ${result.title}`}
                onSubmit={submit}
                className="space-y-3 border-t pt-3"
              >
                <fieldset disabled={busy} className="space-y-3">
                  <legend>Nuevo avance manual</legend>
                  <label className="block">
                    Valor del avance
                    <Input
                      required
                      inputMode="decimal"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                    />
                  </label>
                  <label className="block">
                    Fecha efectiva (UTC)
                    <Input
                      required
                      type="date"
                      min={goal.from}
                      max={
                        goal.to < new Date().toISOString().slice(0, 10)
                          ? goal.to
                          : new Date().toISOString().slice(0, 10)
                      }
                      value={effectiveDate}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </label>
                  <label className="block">
                    Comentario del avance
                    <textarea
                      required
                      maxLength={2000}
                      className={selectClass + ' h-24'}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                    />
                  </label>
                  <p className="text-sm">
                    El historial es inmutable. Una corrección se registra como
                    una nueva entrada.
                  </p>
                  <Button type="submit">Registrar avance</Button>
                </fieldset>
              </form>
            )}
        </>
      )}
    </article>
  );
}
function ProgressHistory({
  fetchApi,
  goalId,
  resultId,
  refreshKey,
}: {
  fetchApi: SessionFetch;
  goalId: string;
  resultId: string;
  refreshKey: number;
}) {
  const [page, setPage] = useState(1);
  const load = useCallback(
    (signal: AbortSignal) =>
      getProgress(fetchApi, goalId, resultId, page, signal),
    [fetchApi, goalId, resultId, page],
  );
  const resource = useBiResource(load, true, null, refreshKey);
  return (
    <>
      {Boolean(resource.error) && (
        <BiFailure error={resource.error} onRetry={resource.reload} />
      )}
      {resource.data && (
        <>
          <DataTable
            caption="Historial inmutable de avances"
            headers={[
              'Fecha efectiva UTC',
              'Valor',
              'Comentario',
              'Registro UTC',
              'Registrado por',
            ]}
          >
            {resource.data.items.map((row) => (
              <tr key={row.id}>
                <th scope="row" className="border-b p-3">
                  {row.effectiveDate}
                </th>
                <td className="border-b p-3">{exact(row.value)}</td>
                <td className="max-w-sm break-words border-b p-3">
                  {row.comment}
                </td>
                <td className="border-b p-3">{timestamp(row.recordedAt)}</td>
                <td className="break-all border-b p-3">{row.recordedById}</td>
              </tr>
            ))}
          </DataTable>
          <BiPagination
            meta={resource.data.meta}
            onChange={setPage}
            label="avances"
          />
        </>
      )}
    </>
  );
}
