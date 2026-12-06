import { NextResponse } from 'next/server';
import { getStore, hasSupabase } from '@/lib/store';
import { effectivePlan } from '@/lib/plans';
import { getLedger, usageSummary } from '@/lib/wallet';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Profile page data: plan, balance, today's usage and the latest wallet transactions. */
export async function GET() {
  if (!hasSupabase()) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const user = await getStore().getCurrent();
  if (!user) return NextResponse.json({ error: 'no_user' }, { status: 401 });

  const [usage, ledger] = await Promise.all([usageSummary(user), getLedger(user.id, 10)]);
  return NextResponse.json({
    plan: user.plan ?? 'free',
    effectivePlan: effectivePlan(user),
    nextPlan: user.nextPlan ?? null,
    autoRenew: user.autoRenew ?? true,
    balance: user.balance ?? 0,
    paidUntil: user.paidUntil,
    usage,
    ledger
  });
}
