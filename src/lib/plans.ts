/**
 * Plans, prices and limits — the single source of truth.
 *
 * Plain module (no `server-only`): the pricing/checkout/profile pages need these
 * in the browser and the API routes need them on the server. The SQL functions
 * (supabase/migrations/20261205000000_plans_wallet.sql) never hard-code a price;
 * the server passes these in.
 */

export type PlanKey = 'free' | 'pro' | 'pro_plus';
export type QuotaKind = 'lesson' | 'test' | 'detailed';

export const PLAN_KEYS: PlanKey[] = ['free', 'pro', 'pro_plus'];
export function isPlanKey(v: unknown): v is PlanKey {
  return typeof v === 'string' && (PLAN_KEYS as string[]).includes(v);
}

export type PlanDef = {
  /** UZS per 24h block */
  price: number;
  /** null = unlimited */
  lessonsPerDay: number | null;
  testsPerDay: number | null;
  /** Mufassal (detailed AI board) requests per window; windowDays 1 = Tashkent calendar day, >1 = rolling */
  detailed: { limit: number; windowDays: number };
};

export const PLANS: Record<PlanKey, PlanDef> = {
  free: { price: 0, lessonsPerDay: 10, testsPerDay: 3, detailed: { limit: 2, windowDays: 3 } },
  pro: { price: 2000, lessonsPerDay: null, testsPerDay: null, detailed: { limit: 2, windowDays: 1 } },
  pro_plus: { price: 5000, lessonsPerDay: null, testsPerDay: null, detailed: { limit: 100, windowDays: 1 } }
};

/** One funded block = 24 hours. */
export const BLOCK_HOURS = 24;

export const TOPUP_PRESETS = [2000, 5000, 10000, 50000] as const;
export const MIN_TOPUP = 2000;
export const MAX_TOPUP = 1_000_000;

export function isValidTopup(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= MIN_TOPUP && n <= MAX_TOPUP;
}

type PlanFields = {
  plan?: PlanKey | null;
  paidUntil?: string | null;
  disabledAt?: string | null;
};

/**
 * The plan whose limits apply right now: the user's plan while a funded/granted
 * block is running, otherwise Free. Granted days on a legacy account with no
 * plan count as Pro.
 */
export function effectivePlan(user: PlanFields | null | undefined): PlanKey {
  if (!user || user.disabledAt) return 'free';
  const active = !!user.paidUntil && new Date(user.paidUntil).getTime() > Date.now();
  if (!active) return 'free';
  return user.plan && user.plan !== 'free' ? user.plan : 'pro';
}

/** Whole days the balance can still pay for on a plan. */
export function daysCovered(balance: number, plan: PlanKey): number {
  const price = PLANS[plan].price;
  return price > 0 ? Math.max(0, Math.floor(balance / price)) : 0;
}
