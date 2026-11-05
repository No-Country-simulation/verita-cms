import {ActivityRepository} from '../../business-intelligence/repositories/activity.repository';
import { NotFoundError } from '../../../common/errors/application.error';
import { BillingAccessRepository } from '../../billing/access';
import { Optional, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
export type {DashboardData} from '../../business-intelligence/repositories/activity.repository';
export interface TestimonialMetrics {
  views: number;
  clicks: number;
  plays: number;
}
@Injectable()
export class AnalyticsRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly commercial?: BillingAccessRepository,
  ) {}

  async isPublishedTestimonial(
    tenantId: string,
    testimonialId: string,
  ): Promise<boolean> {
    const row = await this.prisma.testimonial.findFirst({
      where: { id: testimonialId, tenantId, status: { code: 'published' } },
      select: { id: true },
    });
    return row !== null;
  }

  getDashboard(tenantId: string) {
    return new ActivityRepository(this.prisma).legacy(tenantId);
  }

  async trackEvent(
    tenantId: string,
    event: {
      eventType: string;
      testimonialId?: string;
      source?: string;
      metadata?: Record<string, unknown>;
    },
  ): Promise<void> {
    const write = async (tx: Prisma.TransactionClient) => {
      const testimonial = event.testimonialId
        ? await tx.testimonial.findFirst({
            where: { id: event.testimonialId, tenantId },
            select: { id: true },
          })
        : null;
      if (!testimonial)
        throw new NotFoundError('Testimonial not found for this tenant');

      const eventTypeRecord = await tx.analyticsEventType.upsert({
        where: { code: event.eventType },
        update: {},
        create: { code: event.eventType },
      });

      await tx.analyticsEvent.create({
        data: {
          tenantId,
          eventTypeId: eventTypeRecord.id,
          testimonialId: testimonial.id,
          source: event.source ?? 'public',
          ipHash: event.metadata?.ip
            ? createHash('sha256')
                .update(String(event.metadata.ip))
                .digest('hex')
            : null,
        },
      });
    };
    if (this.commercial?.enabled)
      await this.commercial.mutate(tenantId, write, { feature: 'analytics' });
    else await write(this.prisma);
  }

  async getTestimonialMetrics(
    tenantId: string,
    testimonialId: string,
  ): Promise<TestimonialMetrics> {
    const [views, clicks, plays] = await Promise.all([
      this.prisma.analyticsEvent.count({
        where: { tenantId, testimonialId, eventType: { code: 'view' } },
      }),
      this.prisma.analyticsEvent.count({
        where: { tenantId, testimonialId, eventType: { code: 'click' } },
      }),
      this.prisma.analyticsEvent.count({
        where: { tenantId, testimonialId, eventType: { code: 'play' } },
      }),
    ]);

    return { views, clicks, plays };
  }

  async getEngagementCounts(
    tenantId: string,
    testimonialIds: string[],
  ): Promise<Map<string, { views: number; clicks: number }>> {
    const result = new Map<string, { views: number; clicks: number }>();
    if (!testimonialIds.length) return result;

    for (const id of testimonialIds) {
      result.set(id, { views: 0, clicks: 0 });
    }

    const counts = await this.prisma.analyticsEvent.groupBy({
      by: ['testimonialId', 'eventTypeId'],
      where: {
        tenantId,
        testimonialId: { in: testimonialIds },
        testimonial: { tenantId },
      },
      _count: true,
    });

    const eventTypes = await this.prisma.analyticsEventType.findMany();
    const typeMap = new Map(eventTypes.map((t) => [t.id, t.code]));

    for (const count of counts) {
      const code = typeMap.get(count.eventTypeId);
      const metrics = result.get(count.testimonialId);
      if (metrics) {
        if (code === 'view') metrics.views += count._count;
        if (code === 'click') metrics.clicks += count._count;
      }
    }

    return result;
  }
}
