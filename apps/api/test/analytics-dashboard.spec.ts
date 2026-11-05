import { AnalyticsRepository } from '../src/modules/analytics/repositories/analytics.repository';
import { ActivityRepository } from '../src/modules/business-intelligence/repositories/activity.repository';
import type { PrismaService } from '../src/modules/database/prisma.service';

describe('legacy analytics dashboard through the shared BI activity reader', () => {
  const first = new Date('2024-02-01T01:00:00Z'),
    at = new Date('2024-03-01T00:00:00Z');
  function setup(id = '1') {
    const rows = [
      {
        id,
        testimonialId: 'own-id',
        createdAt: first,
        eventType: 'view',
        source: 'widget',
        authorName: 'Autora sintética',
        excerpt: '😀'.repeat(160),
      },
    ];
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ at }])
      .mockResolvedValueOnce([
        { count: 80n, views: 80n, clicks: 0n, plays: 0n, first },
      ])
      .mockResolvedValueOnce(rows);
    const db = { $queryRaw: query, $transaction: jest.fn() };
    db.$transaction.mockImplementation((read: (tx: unknown) => unknown) =>
      read(db),
    );
    return {
      db,
      query,
      repo: new AnalyticsRepository(db as unknown as PrismaService),
    };
  }
  it('preserves accumulated totals, the 50-event window, numeric IDs and contextual extracts', async () => {
    const { repo } = setup();
    expect(await repo.getDashboard('tenant-a')).toMatchObject({
      totalViews: 80,
      totalClicks: 0,
      totalPlays: 0,
      recentEventsLimit: 50,
      observedAt: at.toISOString(),
      period: {
        kind: 'all_time',
        from: first.toISOString(),
        to: at.toISOString(),
      },
      events: [
        {
          id: 1,
          testimonialId: 'own-id',
          testimonial: {
            authorName: 'Autora sintética',
            excerpt: '😀'.repeat(160),
          },
        },
      ],
    });
  });
  it('scopes events and references in both queries without individual testimonial reads', async () => {
    const { db, query, repo } = setup();
    await repo.getDashboard('tenant-a');
    expect(db.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ isolationLevel: 'RepeatableRead' }),
    );
    for (const [sql] of query.mock.calls.slice(1)) {
      expect(sql.values).toContain('tenant-a');
      expect(sql.strings.join('?')).toContain('t.tenant_id=e.tenant_id');
      expect(sql.strings.join('?')).toContain('t.id=e.testimonial_id');
    }
    const rows = query.mock.calls[2][0];
    expect(rows.values).toContain(50);
    expect(rows.strings.join('?')).toContain(
      'ORDER BY e.created_at DESC,e.id DESC',
    );
    expect(query).toHaveBeenCalledTimes(3);
  });
  it('reports empty all-time scope without inventing a first observation', async () => {
    const { query, repo } = setup();
    query
      .mockReset()
      .mockResolvedValueOnce([{ at }])
      .mockResolvedValueOnce([
        { count: 0n, views: 0n, clicks: 0n, plays: 0n, first: null },
      ])
      .mockResolvedValueOnce([]);
    expect(await repo.getDashboard('empty')).toMatchObject({
      totalViews: 0,
      events: [],
      period: { kind: 'all_time', from: null },
    });
  });
  it('rejects unsafe numeric IDs in the legacy contract instead of rounding', async () => {
    await expect(
      setup('9007199254740993').repo.getDashboard('tenant-a'),
    ).rejects.toThrow('BI_COUNT_OUT_OF_RANGE');
  });
  it('delegates the compatibility endpoint to BI', async () => {
    const legacy = jest
      .spyOn(ActivityRepository.prototype, 'legacy')
      .mockResolvedValue({ events: [] } as never);
    try {
      await new AnalyticsRepository({} as PrismaService).getDashboard(
        'tenant-a',
      );
      expect(legacy).toHaveBeenCalledWith('tenant-a');
    } finally {
      legacy.mockRestore();
    }
  });
});
