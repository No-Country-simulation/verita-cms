import { describe, it, expect, vi } from 'vitest';
import {
  getOverview,
  getActivity,
  sendGoalCommand,
  scopeParams,
} from './unified-api';
import { emptyScope } from './unified-schemas';
import { overviewFixture } from './unified-fixtures';
import { parseScope, scopeChanges } from './analytical-query';
import { biHref } from './query';
import type { SessionFetch } from '@/lib/api/validated-response';
describe('unified BI contracts', () => {
  it('keeps repeated filters in URLs and isolates run status from testimonial states', () => {
    const scope = {
      ...emptyScope(),
      categoryId: ['none'],
      status: ['published', 'draft'] as ('published' | 'draft')[],
      source: ['widget'] as 'widget'[],
    };
    const href = biHref(
      new URLSearchParams('view=summary&tenantId=foreign'),
      scopeChanges(scope),
    );
    const parsed = parseScope(new URLSearchParams(href.split('?')[1]));
    expect(parsed.success && parsed.data).toEqual(scope);
    expect(href).not.toContain('tenantId');
    expect(scopeParams(scope).getAll('status')).toEqual(['published', 'draft']);
    expect(
      biHref(new URLSearchParams(href.split('?')[1]), { view: 'statistics' }),
    ).toBe('/admin/business-intelligence?view=statistics');
  });
  it('rejects invalid filter scope and keeps large decimal strings exact', async () => {
    expect(parseScope(new URLSearchParams('tagId=foreign')).success).toBe(
      false,
    );
    const fetch = vi.fn().mockResolvedValue({
      success: true,
      data: overviewFixture(),
    }) as SessionFetch;
    expect(
      (await getOverview(fetch, new URLSearchParams())).data.metrics.views
        .value,
    ).toBe('9007199254740993');
  });
  it('rejects malformed API metrics and pagination instead of presenting zeros', async () => {
    const bad = overviewFixture();
    Object.assign(bad.metrics.views, { value: 9007199254740993 });
    await expect(
      getOverview(
        vi.fn().mockResolvedValue({ success: true, data: bad }),
        new URLSearchParams(),
      ),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
    await expect(
      getActivity(
        vi.fn().mockResolvedValue({
          success: true,
          data: [],
          meta: { total: 0, page: 1, limit: 50 },
        }),
        new URLSearchParams(),
      ),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  });
  it('sends exact immutable intent and required idempotency key through BI only', async () => {
    const fetch = vi.fn().mockResolvedValue({
      success: true,
      data: {
        id: '22222222-2222-4222-8222-222222222222',
        state: 'closed',
        version: 3,
      },
    });
    await sendGoalCommand(
      fetch,
      {
        path: '/bi/objectives/22222222-2222-4222-8222-222222222222/transitions',
        method: 'POST',
        body: { expectedVersion: 2, action: 'close' },
        receipt: 'goal',
      },
      'intent-one',
    );
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/bi/objectives/'),
      expect.objectContaining({
        headers: { 'Idempotency-Key': 'intent-one' },
        body: '{"expectedVersion":2,"action":"close"}',
      }),
    );
    expect(() =>
      sendGoalCommand(
        fetch,
        {
          path: '/analytics/dashboard',
          method: 'POST',
          body: {},
          receipt: 'goal',
        },
        'k',
      ),
    ).toThrow('BI_COMMAND_PATH_INVALID');
  });
});
