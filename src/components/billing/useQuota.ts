'use client';

import { useCallback, useRef, useState } from 'react';
import { api } from '@/lib/client';
import type { PlanKey } from '@/lib/plans';

export type QuotaInfo = { plan: PlanKey; limit: number | null; used: number; resetAt: string | null };

/**
 * Counts a lesson / mock test against the user's plan (server: POST /api/usage/start).
 *
 *   const { denied, take } = useQuota('test', topicKey);
 *   if (!(await take(attemptNo))) …   // denied → render <LimitReached info={denied} />
 *
 * `token` makes the call idempotent per attempt, so React StrictMode's double
 * effect run (or a re-render) never counts the same start twice. A network or
 * server hiccup lets the student through — metering must never block learning.
 */
export function useQuota(kind: 'lesson' | 'test', key: string, grade = 1) {
  const [denied, setDenied] = useState<QuotaInfo | null>(null);
  const last = useRef<{ id: string; p: Promise<boolean> } | null>(null);

  const take = useCallback(
    (token: string | number = '') => {
      const id = `${key}:${token}`;
      if (last.current?.id === id) return last.current.p;
      const p = (async () => {
        const { ok, data } = await api<{ allowed: boolean } & QuotaInfo>('/api/usage/start', {
          method: 'POST',
          json: { kind, key, grade }
        }).catch(() => ({ ok: false, data: null }));
        if (ok && data && data.allowed === false) {
          setDenied({ plan: data.plan, limit: data.limit, used: data.used, resetAt: data.resetAt });
          return false;
        }
        setDenied(null);
        return true;
      })();
      last.current = { id, p };
      return p;
    },
    [kind, key, grade]
  );

  return { denied, take };
}
