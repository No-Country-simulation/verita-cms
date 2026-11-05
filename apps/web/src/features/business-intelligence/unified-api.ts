import { z } from 'zod';
import { ApiError } from '@/lib/api';
import {
  sessionRequest,
  type SessionFetch,
} from '@/lib/api/validated-response';
import {
  overviewSchema,
  breakdownsSchema,
  catalogSchema,
  activityRowSchema,
  activityMetaSchema,
  pageMetaSchema,
  kpiSchema,
  objectiveSchema,
  progressEntrySchema,
  dimensionId,
  type Scope,
} from './unified-schemas';
export function scopeParams(
  scope: Scope,
  range?: { from: string; to: string },
) {
  const params = new URLSearchParams(range);
  for (const key of ['categoryId', 'tagId', 'status', 'source'] as const)
    for (const id of scope[key]) params.append(key, id);
  if (scope.ratingMin !== undefined)
    params.set('ratingMin', String(scope.ratingMin));
  if (scope.ratingMax !== undefined)
    params.set('ratingMax', String(scope.ratingMax));
  return params;
}
export const getOverview = (
  fetch: SessionFetch,
  params: URLSearchParams,
  signal?: AbortSignal,
) =>
  sessionRequest(fetch, `/bi/overview?${params}`, overviewSchema, { signal });
export const getBreakdowns = (
  fetch: SessionFetch,
  params: URLSearchParams,
  signal?: AbortSignal,
) =>
  sessionRequest(fetch, `/bi/breakdowns?${params}`, breakdownsSchema, {
    signal,
  });
export const getCatalog = (fetch: SessionFetch, signal?: AbortSignal) =>
  sessionRequest(fetch, '/bi/metric-catalog', catalogSchema, { signal });
async function page<T extends z.ZodType, M extends typeof pageMetaSchema>(
  fetch: SessionFetch,
  path: string,
  item: T,
  meta: M,
  signal?: AbortSignal,
) {
  const response = await sessionRequest(fetch, path, z.array(item), { signal });
  const parsed = meta.safeParse(response.meta);
  if (!parsed.success)
    throw new ApiError('Respuesta paginada inválida', 'INVALID_RESPONSE');
  return { items: response.data, meta: parsed.data };
}
export const getActivity = (
  fetch: SessionFetch,
  params: URLSearchParams,
  signal?: AbortSignal,
) =>
  page(
    fetch,
    `/bi/activity?${params}`,
    activityRowSchema,
    activityMetaSchema,
    signal,
  );
export const getFilterOptions = (
  fetch: SessionFetch,
  params: URLSearchParams,
  signal?: AbortSignal,
) =>
  page(
    fetch,
    `/bi/filter-options?${params}`,
    z.object({ id: dimensionId, name: z.string() }),
    pageMetaSchema.extend({
      availability: z.enum(['available', 'TAGS_NOT_OBSERVED']),
    }),
    signal,
  );
export const listKpis = (
  fetch: SessionFetch,
  params: URLSearchParams,
  signal?: AbortSignal,
) => page(fetch, `/bi/kpis?${params}`, kpiSchema, pageMetaSchema, signal);
export const listObjectives = (
  fetch: SessionFetch,
  params: URLSearchParams,
  signal?: AbortSignal,
) =>
  page(
    fetch,
    `/bi/objectives?${params}`,
    objectiveSchema,
    pageMetaSchema,
    signal,
  );
export type GoalKind = 'kpis' | 'objectives';
export const getKpi = (fetch: SessionFetch, id: string, signal?: AbortSignal) =>
  sessionRequest(fetch, `/bi/kpis/${encodeURIComponent(id)}`, kpiSchema, {
    signal,
  });
export const getObjective = (
  fetch: SessionFetch,
  id: string,
  signal?: AbortSignal,
) =>
  sessionRequest(
    fetch,
    `/bi/objectives/${encodeURIComponent(id)}`,
    objectiveSchema,
    { signal },
  );
export const getProgress = (
  fetch: SessionFetch,
  objectiveId: string,
  resultId: string,
  pageNumber: number,
  signal?: AbortSignal,
) =>
  page(
    fetch,
    `/bi/objectives/${encodeURIComponent(objectiveId)}/key-results/${encodeURIComponent(resultId)}/progress?page=${pageNumber}`,
    progressEntrySchema,
    pageMetaSchema,
    signal,
  );
const receipt = z.object({
  id: z.uuid(),
  state: z.enum(['draft', 'active', 'closed', 'archived']),
  version: z.number().int(),
});
const resultReceipt = z.object({
  id: z.uuid(),
  objectiveId: z.uuid(),
  version: z.number().int(),
  objectiveVersion: z.number().int(),
});
const progressReceipt = z.object({
  id: z.uuid(),
  resultVersion: z.number().int(),
  objectiveVersion: z.number().int(),
});
export type GoalCommand = {
  path: string;
  method: 'POST' | 'PATCH';
  body: unknown;
  receipt: 'goal' | 'result' | 'progress';
};
export function sendGoalCommand(
  fetch: SessionFetch,
  command: GoalCommand,
  key: string,
) {
  // Paths are constructed only by the BI UI; never permit an external or non-BI target.
  if (!/^\/bi\/(kpis|objectives)(\/[a-zA-Z0-9/-]+)?$/.test(command.path))
    throw new Error('BI_COMMAND_PATH_INVALID');
  const init: RequestInit = {
    method: command.method,
    body: JSON.stringify(command.body),
    headers: command.method === 'POST' ? { 'Idempotency-Key': key } : {},
  };
  if (command.receipt === 'progress')
    return sessionRequest(fetch, command.path, progressReceipt, init);
  if (command.receipt === 'result')
    return sessionRequest(fetch, command.path, resultReceipt, init);
  return sessionRequest(fetch, command.path, receipt, init);
}

export const listAssignees = (fetch: SessionFetch, pageNumber: number) =>
  page(
    fetch,
    `/bi/assignees?page=${pageNumber}`,
    z.object({ id: z.uuid(), email: z.string() }),
    pageMetaSchema,
  );
