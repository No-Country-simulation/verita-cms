'use client';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api';
import type { SessionFetch } from '@/lib/api/validated-response';
import { sendGoalCommand, type GoalCommand } from './unified-api';
export function useGoalCommand(
  fetchApi: SessionFetch,
  onSuccess: (id: string) => void,
  onConflict?: () => void,
) {
  const alive = useRef(true),
    locked = useRef(false),
    intent = useRef<{ command: GoalCommand; key: string } | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(),
    [uncertain, setUncertain] = useState(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function execute(command: GoalCommand) {
    if (locked.current || !alive.current) return;
    if (
      intent.current &&
      JSON.stringify(intent.current.command) !== JSON.stringify(command)
    )
      return;
    const saved = intent.current ?? { command, key: crypto.randomUUID() };
    intent.current = saved;
    locked.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const result = await sendGoalCommand(fetchApi, saved.command, saved.key);
      if (alive.current) {
        intent.current = null;
        setUncertain(false);
        onSuccess(result.data.id);
      }
    } catch (failure) {
      if (!alive.current) return;
      const ambiguous =
        !(failure instanceof ApiError) ||
        failure.code === 'INVALID_RESPONSE' ||
        (failure.status ?? 500) >= 500;
      if (!ambiguous) intent.current = null;
      setUncertain(ambiguous);
      setError(failure);
      if (failure instanceof ApiError && failure.status === 409) onConflict?.();
    } finally {
      locked.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return {
    busy,
    error,
    uncertain,
    execute,
    repeat: () => {
      if (intent.current) void execute(intent.current.command);
    },
    resetAfterRead: () => {
      if (!locked.current) {
        intent.current = null;
        setUncertain(false);
        setError(undefined);
      }
    },
  };
}
