import { NextRequest, NextResponse } from 'next/server';
import { getStore, hasSupabase } from '@/lib/store';
import { consumeQuota } from '@/lib/wallet';
import { sameOrigin } from '@/lib/origin';
import { rateLimit, clientIp } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Called by the lesson / mock-test players when one starts. Counts it against
 * the user's plan (Free: 10 lessons and 3 tests a day; paid plans: unlimited) and
 * answers `{ allowed, plan, used, limit, resetAt }`.
 *
 * Silently registers the visitor when there is no account yet (grade-11 pages
 * can be deep-linked before any other call created one).
 */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'bad_origin' }, { status: 403 });
  // Not configured (cookie demo mode): no metering.
  if (!hasSupabase()) return NextResponse.json({ allowed: true, plan: 'pro', limit: null, used: 0, resetAt: null });
  if (!rateLimit(`usage:${clientIp(req)}`, 120, 60_000)) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const body = await req.json().catch(() => ({}));
  const kind = body.kind === 'lesson' || body.kind === 'test' ? body.kind : null;
  const key = typeof body.key === 'string' ? body.key.slice(0, 120) : '';
  if (!kind || !key) return NextResponse.json({ error: 'bad_request' }, { status: 400 });

  const store = getStore();
  const user = (await store.getCurrent()) ?? (await store.ensureUser({ grade: Math.min(11, Math.max(1, Number(body.grade) || 1)), locale: 'uz' }));
  if (user.disabledAt) return NextResponse.json({ error: 'account_disabled' }, { status: 403 });

  try {
    const r = await consumeQuota(user, kind, key);
    return NextResponse.json({ allowed: r.allowed, plan: r.plan, limit: r.limit, used: r.used, resetAt: r.resetAt });
  } catch {
    // A metering outage must not lock students out of learning.
    return NextResponse.json({ allowed: true, plan: 'free', limit: null, used: 0, resetAt: null });
  }
}
