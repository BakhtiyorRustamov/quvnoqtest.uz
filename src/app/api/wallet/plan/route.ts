import { NextRequest, NextResponse } from 'next/server';
import { getStore, hasSupabase } from '@/lib/store';
import { isPlanKey } from '@/lib/plans';
import { setUserPlan } from '@/lib/wallet';
import { sameOrigin } from '@/lib/origin';
import { rateLimit, clientIp } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Choose a plan, or `free` to stop auto-renewing. With no running block the plan
 * starts now (if the balance covers it); otherwise it takes effect at renewal.
 */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: 'bad_origin' }, { status: 403 });
  if (!hasSupabase()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  if (!rateLimit(`plan:${clientIp(req)}`, 30, 60_000)) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const user = await getStore().getCurrent();
  if (!user) return NextResponse.json({ error: 'no_user' }, { status: 401 });
  if (user.disabledAt) return NextResponse.json({ error: 'account_disabled' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  if (!isPlanKey(body.plan)) return NextResponse.json({ error: 'bad_plan' }, { status: 400 });

  try {
    const state = await setUserPlan(user.id, body.plan);
    return NextResponse.json({ ok: true, state });
  } catch {
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
