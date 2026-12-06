import 'server-only';
import { sbAdmin } from './supabaseAdmin';
import { tashkentDayStart, tashkentNextDayStart, tashkentToday } from './tashkent';
import {
  PLANS,
  effectivePlan,
  type PlanKey,
  type QuotaKind
} from './plans';
import type { UserRecord } from './store/types';

const HOUR = 3600_000;

export type WalletState = {
  plan: PlanKey;
  paidUntil: string | null;
  balance: number;
  charged: boolean;
};

function toState(d: any): WalletState | null {
  if (!d) return null;
  return {
    plan: d.plan as PlanKey,
    paidUntil: d.paid_until ?? null,
    balance: Number(d.balance ?? 0),
    charged: !!d.charged
  };
}

const PRICES = { p_price_pro: PLANS.pro.price, p_price_plus: PLANS.pro_plus.price };

/** Starts the next 24h block if one is due and affordable. */
export async function settleUser(userId: string): Promise<WalletState | null> {
  const { data, error } = await sbAdmin().rpc('wallet_settle', { p_user: userId, ...PRICES });
  if (error) throw error;
  return toState(data);
}

/** Picks a plan (or 'free' = stop auto-renew). Takes effect now if no block is running, else at renewal. */
export async function setUserPlan(userId: string, plan: PlanKey): Promise<WalletState | null> {
  const { data, error } = await sbAdmin().rpc('wallet_set_plan', { p_user: userId, p_plan: plan, ...PRICES });
  if (error) throw error;
  return toState(data);
}

/** Adds money to the wallet (idempotent per payment id). Returns the new balance. */
export async function creditWallet(
  userId: string,
  amount: number,
  kind: 'topup' | 'clawback' | 'adjust',
  opts: { paymentId?: string; note?: string } = {}
): Promise<number> {
  const { data, error } = await sbAdmin().rpc('wallet_credit', {
    p_user: userId,
    p_amount: Math.trunc(amount),
    p_kind: kind,
    p_payment: opts.paymentId ?? null,
    p_note: opts.note ?? null
  });
  if (error) throw error;
  return Number(data ?? 0);
}

export type LedgerRow = { id: number; kind: string; amount: number; balanceAfter: number; plan: string | null; note: string | null; createdAt: string };

export async function getLedger(userId: string, limit = 10): Promise<LedgerRow[]> {
  const { data } = await sbAdmin()
    .from('wallet_ledger')
    .select('id, kind, amount, balance_after, plan, note, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  return (data ?? []).map((r: any) => ({
    id: r.id,
    kind: r.kind,
    amount: Number(r.amount),
    balanceAfter: Number(r.balance_after),
    plan: r.plan,
    note: r.note,
    createdAt: r.created_at
  }));
}

// ---------------------------------------------------------------- quotas

export type QuotaResult = {
  allowed: boolean;
  plan: PlanKey;
  kind: QuotaKind;
  /** null = unlimited */
  limit: number | null;
  used: number;
  /** when a slot frees up again (ISO), set only when denied */
  resetAt: string | null;
  /** pass to refundQuota() if the work behind this slot fails */
  eventId: number | null;
};

/** Window start + limit for a kind on a plan. */
function windowFor(plan: PlanKey, kind: QuotaKind): { limit: number | null; since: Date; windowMs: number | null } {
  const def = PLANS[plan];
  if (kind === 'lesson') return { limit: def.lessonsPerDay, since: tashkentDayStart(), windowMs: null };
  if (kind === 'test') return { limit: def.testsPerDay, since: tashkentDayStart(), windowMs: null };
  const { limit, windowDays } = def.detailed;
  if (windowDays <= 1) return { limit, since: tashkentDayStart(), windowMs: null };
  const windowMs = windowDays * 24 * HOUR;
  return { limit, since: new Date(Date.now() - windowMs), windowMs };
}

/**
 * Counts one lesson / mock test / Mufassal request against the user's plan.
 * Unlimited plans skip the database entirely.
 */
export async function consumeQuota(user: UserRecord, kind: QuotaKind, key = ''): Promise<QuotaResult> {
  const plan = effectivePlan(user);
  const { limit, since, windowMs } = windowFor(plan, kind);
  if (limit === null) {
    return { allowed: true, plan, kind, limit: null, used: 0, resetAt: null, eventId: null };
  }

  const { data, error } = await sbAdmin().rpc('consume_quota', {
    p_user: user.id,
    p_kind: kind,
    p_key: key.slice(0, 120),
    p_limit: limit,
    p_since: since.toISOString(),
    p_day: tashkentToday()
  });
  if (error) throw error;

  const allowed = !!data?.allowed;
  let resetAt: string | null = null;
  if (!allowed) {
    resetAt = windowMs
      ? new Date(new Date(data?.oldest ?? Date.now()).getTime() + windowMs).toISOString()
      : tashkentNextDayStart().toISOString();
  }
  return {
    allowed,
    plan,
    kind,
    limit,
    used: Number(data?.used ?? 0),
    resetAt,
    eventId: data?.event_id ?? null
  };
}

export async function refundQuota(eventId: number | null): Promise<void> {
  if (eventId == null) return;
  try {
    await sbAdmin().rpc('refund_quota', { p_event: eventId });
  } catch {
    /* a failed refund must never break the response */
  }
}

export type UsageSummary = {
  lessons: { used: number; limit: number | null };
  tests: { used: number; limit: number | null };
  detailed: { used: number; limit: number; resetsAt: string | null };
};

/** Usage shown on the profile page. */
export async function usageSummary(user: UserRecord): Promise<UsageSummary> {
  const plan = effectivePlan(user);
  const sb = sbAdmin();
  const count = async (kind: QuotaKind, since: Date) => {
    const { data } = await sb
      .from('usage_events')
      .select('created_at')
      .eq('user_id', user.id)
      .eq('kind', kind)
      .gte('created_at', since.toISOString())
      .order('created_at', { ascending: true });
    return (data ?? []) as { created_at: string }[];
  };
  const l = windowFor(plan, 'lesson');
  const t = windowFor(plan, 'test');
  const d = windowFor(plan, 'detailed');
  const [lessons, tests, detailed] = await Promise.all([count('lesson', l.since), count('test', t.since), count('detailed', d.since)]);
  const resetsAt =
    detailed.length === 0
      ? null
      : d.windowMs
        ? new Date(new Date(detailed[0].created_at).getTime() + d.windowMs).toISOString()
        : tashkentNextDayStart().toISOString();
  return {
    lessons: { used: lessons.length, limit: l.limit },
    tests: { used: tests.length, limit: t.limit },
    detailed: { used: detailed.length, limit: d.limit ?? 0, resetsAt }
  };
}
