import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { activityQuerySchema } from '../contracts/unified-bi.contract';
import { dateRange, type DateRange } from '../dtos/dashboard-query.dto';
import { safeCount } from '../utils/legacy-metrics';
import type { BiActivity } from '../contracts/unified-bi.types';
export interface DashboardData {
  observedAt: string;
  period: { kind: 'all_time'; from: string | null; to: string };
  recentEventsLimit: number;
  totalViews: number;
  totalClicks: number;
  totalPlays: number;
  events: Array<{
    id: number;
    testimonialId: string;
    testimonial: { id: string; authorName: string; excerpt: string };
    eventType: string;
    createdAt: string;
  }>;
}

type ActivityInput = ReturnType<typeof activityQuerySchema.parse>;
type EventRow = {
  id: string;
  createdAt: Date;
  eventType: 'view' | 'click' | 'play';
  source: 'public' | 'public-browser' | 'api' | 'widget' | 'other';
  testimonialId: string;
  authorName: string;
  excerpt: string;
};
/** One operational reader; legacy all-time and BI period views select explicit scopes. */
@Injectable()
export class ActivityRepository {
  constructor(private readonly prisma: PrismaService) {}
  private snapshot(
    tenantId: string,
    range: DateRange | null,
    query: Pick<ActivityInput, 'eventType' | 'source' | 'page'>,
    limit: 20 | 50,
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        const [clock] = await tx.$queryRaw<
          Array<{ at: Date }>
        >`SELECT statement_timestamp() AS at`;
        if (!clock) throw new Error('BI_ACTIVITY_CLOCK_UNAVAILABLE');
        const source = Prisma.sql`CASE WHEN e.source IN ('public','public-browser','api','widget') THEN e.source ELSE 'other' END`;
        const joins = Prisma.sql`FROM analytics_events e JOIN testimonials t ON t.tenant_id=e.tenant_id AND t.id=e.testimonial_id
        JOIN analytics_event_types k ON k.id=e.event_type_id`;
        const where = Prisma.sql`e.tenant_id=${tenantId}::uuid AND e.created_at<=${clock.at}
        AND ${range ? Prisma.sql`e.created_at>=(${range.from}::date::timestamp AT TIME ZONE 'UTC') AND e.created_at<((${range.to}::date+1)::timestamp AT TIME ZONE 'UTC')` : Prisma.sql`TRUE`}
        AND ${range ? Prisma.sql`k.code IN ('view','click','play')` : Prisma.sql`TRUE`}
        AND ${query.eventType.length ? Prisma.sql`k.code IN (${Prisma.join(query.eventType)})` : Prisma.sql`TRUE`}
        AND ${query.source.length ? Prisma.sql`${source} IN (${Prisma.join(query.source)})` : Prisma.sql`TRUE`}`;
        const [total] = await tx.$queryRaw<
          Array<{
            count: bigint;
            views: bigint;
            clicks: bigint;
            plays: bigint;
            first: Date | null;
          }>
        >(Prisma.sql`
        SELECT count(*) AS count,count(*) FILTER(WHERE k.code='view') AS views,count(*) FILTER(WHERE k.code='click') AS clicks,
          count(*) FILTER(WHERE k.code='play') AS plays,min(e.created_at) AS first ${joins} WHERE ${where}`);
        const rows = await tx.$queryRaw<EventRow[]>(Prisma.sql`
        SELECT e.id::text AS id,e.created_at AS "createdAt",k.code AS "eventType",${source} AS source,
          t.id::text AS "testimonialId",t.author_name AS "authorName",left(t.content,160) AS excerpt ${joins}
        WHERE ${where} ORDER BY e.created_at DESC,e.id DESC LIMIT ${limit} OFFSET ${(query.page - 1) * limit}`);
        return {
          at: clock.at,
          total: total ?? {
            count: 0n,
            views: 0n,
            clicks: 0n,
            plays: 0n,
            first: null,
          },
          rows,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 10000,
      },
    );
  }
  async legacy(tenantId: string): Promise<DashboardData> {
    const snapshot = await this.snapshot(
      tenantId,
      null,
      { eventType: [], source: [], page: 1 },
      50,
    );
    return {
      observedAt: snapshot.at.toISOString(),
      period: {
        kind: 'all_time',
        from: snapshot.total.first?.toISOString() ?? null,
        to: snapshot.at.toISOString(),
      },
      recentEventsLimit: 50,
      totalViews: safeCount(snapshot.total.views),
      totalClicks: safeCount(snapshot.total.clicks),
      totalPlays: safeCount(snapshot.total.plays),
      events: snapshot.rows.map((row) => ({
        id: safeCount(BigInt(row.id)),
        testimonialId: row.testimonialId,
        createdAt: row.createdAt.toISOString(),
        eventType: row.eventType,
        testimonial: {
          id: row.testimonialId,
          authorName: row.authorName,
          excerpt: row.excerpt,
        },
      })),
    };
  }
  async read(
    tenantId: string,
    input: unknown,
    now = new Date(),
  ): Promise<BiActivity> {
    const query = activityQuerySchema.parse(input);
    const range = dateRange(
      {
        ...(query.from ? { from: query.from } : {}),
        ...(query.to ? { to: query.to } : {}),
      },
      now,
    );
    const snapshot = await this.snapshot(tenantId, range, query, 20);
    return {
      items: snapshot.rows.map((row) => ({
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        eventType: row.eventType,
        source: row.source,
        testimonial: {
          id: row.testimonialId,
          authorName: row.authorName,
          excerpt: row.excerpt,
        },
      })),
      meta: {
        source: 'operational',
        range,
        observedAt: snapshot.at.toISOString(),
        total: safeCount(snapshot.total.count),
        page: query.page,
        limit: 20,
      },
    };
  }
}
