import { z } from 'zod';
import { daySchema } from './query';
export const metricIds = [
  'inventory_total',
  'inventory_draft',
  'inventory_pending',
  'inventory_approved',
  'inventory_published',
  'inventory_rejected',
  'average_rating',
  'low_rating_share',
  'published_share',
  'categorized_share',
  'tagged_share',
  'observed_creations',
  'views',
  'clicks',
  'plays',
  'ctr',
] as const;
export const decimal = z
  .string()
  .regex(/^-?(?:0|[1-9]\d{0,27})(?:\.\d{1,12})?$/);
export const metricId = z.enum(metricIds);
export const states = [
  'draft',
  'pending',
  'approved',
  'published',
  'rejected',
] as const;
export const sources = [
  'public',
  'public-browser',
  'api',
  'widget',
  'other',
] as const;
export const dimensionId = z.union([z.uuid(), z.literal('none')]);
export const scopeSchema = z
  .object({
    categoryId: z.array(dimensionId).max(20),
    tagId: z.array(dimensionId).max(20),
    status: z.array(z.enum(states)).max(5),
    source: z.array(z.enum(sources)).max(5),
    ratingMin: z.number().int().min(1).max(5).optional(),
    ratingMax: z.number().int().min(1).max(5).optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.ratingMin === undefined ||
      v.ratingMax === undefined ||
      v.ratingMin <= v.ratingMax,
    'El rating mínimo supera al máximo.',
  );
export type Scope = z.infer<typeof scopeSchema>;
export const emptyScope = (): Scope => ({
  categoryId: [],
  tagId: [],
  status: [],
  source: [],
});
export const reasonSchema = z.enum([
  'NO_CUT',
  'TAGS_NOT_OBSERVED',
  'CREATIONS_NOT_OBSERVED',
  'OUTSIDE_COVERAGE',
  'ZERO_DENOMINATOR',
  'WAREHOUSE_UNAVAILABLE',
  'STALE_DATA',
  'OUT_OF_RANGE',
  'FUTURE_PERIOD',
]);
export const measurement = z.discriminatedUnion('status', [
  z
    .object({
      status: z.literal('available'),
      value: decimal,
      reason: z.null(),
    })
    .strict(),
  z
    .object({
      status: z.literal('unavailable'),
      value: z.null(),
      reason: reasonSchema,
    })
    .strict(),
]);
export type Measurement = z.infer<typeof measurement>;
const metrics = z.object(
  Object.fromEntries(metricIds.map((id) => [id, measurement])) as Record<
    (typeof metricIds)[number],
    typeof measurement
  >,
);
const instant = z.string().datetime({ offset: true });
const cut = z.object({
  runId: z.uuid(),
  snapshotAt: instant,
  publishedAt: instant,
});
export const provenanceSchema = z.object({
  observedAt: instant,
  closingCut: cut.nullable(),
  engagementReconciliation: cut.nullable(),
  tagsAtClosingCut: z.enum(['observed', 'not_observed']),
  creationHistoryStartedAt: instant.nullable(),
  staleAfterSeconds: z.number().nonnegative(),
  frequencyHours: z.union([z.literal(1), z.literal(6), z.literal(24)]),
  delayToleranceMinutes: z.union([
    z.literal(30),
    z.literal(60),
    z.literal(120),
  ]),
  closingCutStale: z.boolean().nullable(),
});
export type Provenance = z.infer<typeof provenanceSchema>;
const range = z.object({
  from: daySchema,
  to: daySchema,
  timezone: z.literal('UTC'),
});
const common = {
  catalogVersion: z.literal('bi_metrics_v1'),
  range,
  filters: scopeSchema,
  provenance: provenanceSchema,
  metrics,
};
export const overviewSchema = z.object({
  ...common,
  contractVersion: z.literal('bi_overview_v1'),
  previous: z.object({
    range: range.nullable(),
    provenance: provenanceSchema.nullable(),
    metrics,
  }),
  comparisons: z.object(
    Object.fromEntries(
      metricIds.map((id) => [
        id,
        z.object({ absolute: measurement, relativePercent: measurement }),
      ]),
    ) as Record<
      (typeof metricIds)[number],
      z.ZodObject<{
        absolute: typeof measurement;
        relativePercent: typeof measurement;
      }>
    >,
  ),
  daily: z
    .array(
      z.object({
        date: daySchema,
        sourceSnapshotAt: instant.nullable(),
        metrics,
      }),
    )
    .max(366),
});
const events = {
  views: measurement,
  clicks: measurement,
  plays: measurement,
  ctr: measurement,
};
const group = z.object({
  id: z.string(),
  name: z.string(),
  count: measurement,
  averageRating: measurement,
  ...events,
});
const limited = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    totalGroups: z.string().regex(/^\d+$/),
    truncated: z.boolean(),
  });
export const breakdownsSchema = z.object({
  ...common,
  contractVersion: z.literal('bi_breakdowns_v1'),
  categories: limited(group),
  tags: limited(group),
  tagsAvailability: z.enum(['available', 'TAGS_NOT_OBSERVED']),
  states: z.array(group),
  ratings: z.array(group),
  sources: z.array(z.object({ code: z.enum(sources), ...events })),
  ranking: limited(z.object({ testimonialId: z.uuid(), ...events })),
});
export const catalogSchema = z.object({
  version: z.literal('bi_metrics_v1'),
  metrics: z
    .array(
      z.object({
        id: metricId,
        name: z.string(),
        unit: z.enum(['count', 'rating', 'percentage']),
        temporalScope: z.enum([
          'closing_snapshot',
          'creation_period',
          'event_period',
        ]),
        dimensions: z.array(z.string()),
        formula: z.string(),
        interpretation: z.string(),
        targetMaximum: decimal.optional(),
      }),
    )
    .length(16),
});
export type Catalog = z.infer<typeof catalogSchema>;
export type Overview = z.infer<typeof overviewSchema>;
export type Breakdowns = z.infer<typeof breakdownsSchema>;
export const activityRowSchema = z.object({
  id: z.string().regex(/^\d+$/),
  createdAt: instant,
  eventType: z.enum(['view', 'click', 'play']),
  source: z.enum(sources),
  testimonial: z.object({
    id: z.uuid(),
    authorName: z.string(),
    excerpt: z.string(),
  }),
});
export const pageMetaSchema = z.object({
  page: z.number().int().min(1),
  limit: z.literal(20),
  total: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
});
export const activityMetaSchema = pageMetaSchema.extend({
  source: z.literal('operational'),
  range,
  observedAt: instant,
});
export type ActivityRow = z.infer<typeof activityRowSchema>;
export type ActivityMeta = z.infer<typeof activityMetaSchema>;
const evaluation = z.object({
  current: measurement,
  progress: decimal.nullable(),
  rawProgress: decimal.nullable(),
  evaluatedAt: instant,
  provenance: provenanceSchema.nullable(),
});
const lifecycle = {
  id: z.uuid(),
  title: z.string(),
  ownerId: z.uuid(),
  from: daySchema,
  to: daySchema,
  state: z.enum(['draft', 'active', 'closed', 'archived']),
  version: z.number().int().nonnegative(),
  activatedAt: instant.nullable(),
  closedAt: instant.nullable(),
  archivedAt: instant.nullable(),
  createdAt: instant,
  updatedAt: instant,
};
const auto = {
  metricId,
  catalogVersion: z.literal('bi_metrics_v1'),
  filters: scopeSchema,
};
const result = {
  id: z.uuid(),
  objectiveId: z.uuid(),
  title: z.string(),
  ownerId: z.uuid(),
  baseline: decimal,
  target: decimal,
  version: z.number().int().nonnegative(),
  evaluation,
};
export const resultSchema = z.discriminatedUnion('kind', [
  z.object({ ...result, ...auto, kind: z.literal('automatic') }),
  z.object({
    ...result,
    kind: z.literal('manual'),
    unit: z.enum(['count', 'percentage', 'number']),
  }),
]);
export const kpiSchema = z.object({
  ...lifecycle,
  ...auto,
  baseline: decimal,
  target: decimal,
  evaluation,
});
export const objectiveSchema = z.object({
  ...lifecycle,
  description: z.string(),
  keyResults: z.array(resultSchema).max(20),
  progress: decimal.nullable(),
  evaluationStatus: z.enum(['available', 'unavailable']),
});
export const progressEntrySchema = z.object({
  id: z.uuid(),
  value: decimal,
  effectiveDate: daySchema,
  comment: z.string(),
  recordedAt: instant,
  recordedById: z.uuid(),
});
export type Kpi = z.infer<typeof kpiSchema>;
export type Objective = z.infer<typeof objectiveSchema>;
export type KeyResult = z.infer<typeof resultSchema>;
