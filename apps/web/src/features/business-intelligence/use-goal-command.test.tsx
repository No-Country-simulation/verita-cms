import { it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { ApiError } from '@/lib/api';
import { useGoalCommand } from './use-goal-command';
import type { GoalCommand } from './unified-api';
import { goalId } from './unified-fixtures';
it('recovers an ambiguous POST using the original body and key and prevents another intent', async () => {
  const fetch = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({
        success: true,
        data: { id: goalId, state: 'closed', version: 2 },
      }),
    success = vi.fn();
  const { result } = renderHook(() => useGoalCommand(fetch, success));
  const command: GoalCommand = {
    path: `/bi/objectives/${goalId}/transitions`,
    method: 'POST',
    body: { expectedVersion: 1, action: 'close' },
    receipt: 'goal',
  };
  await act(() => result.current.execute(command));
  expect(result.current.uncertain).toBe(true);
  await act(() =>
    result.current.execute({
      ...command,
      body: { expectedVersion: 1, action: 'archive' },
    }),
  );
  expect(fetch).toHaveBeenCalledTimes(1);
  await act(() => result.current.repeat());
  expect(fetch.mock.calls[0]).toEqual(fetch.mock.calls[1]);
  expect(success).toHaveBeenCalledWith(goalId);
  expect(result.current.uncertain).toBe(false);
});
it('retains a conflict error for review without claiming success', async () => {
  const success = vi.fn(),
    fetch = vi
      .fn()
      .mockRejectedValue(new ApiError('conflict', 'BI_GOAL_CONFLICT', 409));
  const { result } = renderHook(() => useGoalCommand(fetch, success));
  await act(() =>
    result.current.execute({
      path: `/bi/kpis/${goalId}`,
      method: 'PATCH',
      body: { expectedVersion: 1 },
      receipt: 'goal',
    }),
  );
  expect(success).not.toHaveBeenCalled();
  expect(result.current.error).toBeInstanceOf(ApiError);
  expect(result.current.uncertain).toBe(false);
});
