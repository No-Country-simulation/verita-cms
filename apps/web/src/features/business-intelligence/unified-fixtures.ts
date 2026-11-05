import {
  metricIds,
  emptyScope,
  type Overview,
  type Breakdowns,
  type Measurement,
  type Objective,
  type Kpi,
  type Catalog,
} from './unified-schemas';
export const ownId = '11111111-1111-4111-8111-111111111111',
  goalId = '22222222-2222-4222-8222-222222222222',
  resultId = '33333333-3333-4333-8333-333333333333';
export const at = '2026-10-31T12:00:00.000Z';
export const measured = (value: string): Measurement => ({
  status: 'available',
  value,
  reason: null,
});
export const unknown = (
  reason: Extract<Measurement, { status: 'unavailable' }>['reason'],
): Measurement => ({ status: 'unavailable', value: null, reason });
export function overviewFixture(): Overview {
  const metrics = Object.fromEntries(
    metricIds.map((id) => [
      id,
      measured(
        id === 'views'
          ? '9007199254740993'
          : id === 'average_rating'
            ? '4.25'
            : '2',
      ),
    ]),
  ) as Overview['metrics'];
  metrics.ctr = unknown('ZERO_DENOMINATOR');
  const provenance = {
    observedAt: at,
    closingCut: { runId: ownId, snapshotAt: at, publishedAt: at },
    engagementReconciliation: { runId: ownId, snapshotAt: at, publishedAt: at },
    tagsAtClosingCut: 'observed' as const,
    creationHistoryStartedAt: at,
    staleAfterSeconds: 7200,
    frequencyHours: 1 as const,
    delayToleranceMinutes: 60 as const,
    closingCutStale: true,
  };
  return {
    contractVersion: 'bi_overview_v1',
    catalogVersion: 'bi_metrics_v1',
    range: { from: '2026-10-30', to: '2026-10-31', timezone: 'UTC' },
    filters: emptyScope(),
    provenance,
    metrics,
    previous: {
      range: { from: '2026-10-28', to: '2026-10-29', timezone: 'UTC' },
      provenance: null,
      metrics: Object.fromEntries(
        metricIds.map((id) => [id, unknown('OUTSIDE_COVERAGE')]),
      ) as Overview['metrics'],
    },
    comparisons: Object.fromEntries(
      metricIds.map((id) => [
        id,
        {
          absolute: unknown('OUTSIDE_COVERAGE'),
          relativePercent: unknown('ZERO_DENOMINATOR'),
        },
      ]),
    ) as Overview['comparisons'],
    daily: [
      {
        date: '2026-10-30',
        sourceSnapshotAt: null,
        metrics: Object.fromEntries(
          metricIds.map((id) => [id, unknown('NO_CUT')]),
        ) as Overview['metrics'],
      },
      { date: '2026-10-31', sourceSnapshotAt: at, metrics },
    ],
  };
}
export function breakdownsFixture(): Breakdowns {
  const summary = overviewFixture();
  const group = {
    id: ownId,
    name: 'Category A',
    count: measured('2'),
    averageRating: measured('4.25'),
    views: measured('3'),
    clicks: measured('5'),
    plays: measured('1'),
    ctr: measured('166.666666666667'),
  };
  return {
    ...summary,
    contractVersion: 'bi_breakdowns_v1',
    categories: { items: [group], totalGroups: '1', truncated: false },
    tags: {
      items: [{ ...group, name: 'Etiqueta A' }],
      totalGroups: '1',
      truncated: false,
    },
    states: [{ ...group, id: 'published', name: 'published' }],
    ratings: [{ ...group, id: '4', name: '4' }],
    sources: [
      {
        code: 'widget',
        views: group.views,
        clicks: group.clicks,
        plays: group.plays,
        ctr: group.ctr,
      },
    ],
    ranking: {
      items: [
        {
          testimonialId: ownId,
          views: group.views,
          clicks: group.clicks,
          plays: group.plays,
          ctr: group.ctr,
        },
      ],
      totalGroups: '1',
      truncated: false,
    },
    tagsAvailability: 'available',
  };
}
export function catalogFixture(): Catalog {
  return {
    version: 'bi_metrics_v1',
    metrics: metricIds.map((id) => ({
      id,
      name: id,
      unit: id === 'ctr' ? 'percentage' : 'count',
      temporalScope: id === 'views' ? 'event_period' : 'closing_snapshot',
      dimensions: id === 'views' || id === 'ctr' ? ['source'] : [],
      formula: 'fixture only',
      interpretation: 'Fixture sintética',
    })),
  };
}
const lifecycle = {
  id: goalId,
  title: 'Objetivo de prueba',
  ownerId: ownId,
  from: '2026-10-01',
  to: '2026-10-31',
  state: 'active' as const,
  version: 2,
  activatedAt: at,
  closedAt: null,
  archivedAt: null,
  createdAt: at,
  updatedAt: at,
};
const evaluation = {
  current: measured('4'),
  progress: '25',
  rawProgress: '25',
  evaluatedAt: at,
  provenance: null,
};
export function objectiveFixture(): Objective {
  return {
    ...lifecycle,
    description: 'Objetivo sintético',
    progress: '25',
    evaluationStatus: 'available',
    keyResults: [
      {
        id: resultId,
        objectiveId: goalId,
        title: 'Seguimiento asignado',
        ownerId: ownId,
        kind: 'manual',
        unit: 'count',
        baseline: '0',
        target: '16',
        version: 1,
        evaluation,
      },
    ],
  };
}
export function kpiFixture(): Kpi {
  return {
    ...lifecycle,
    title: 'KPI de prueba',
    metricId: 'views',
    catalogVersion: 'bi_metrics_v1',
    filters: emptyScope(),
    baseline: '0',
    target: '16',
    evaluation,
  };
}
