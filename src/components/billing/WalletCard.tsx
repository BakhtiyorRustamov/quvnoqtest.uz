'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useUser } from '@/components/providers/UserProvider';
import { api } from '@/lib/client';
import { PLANS, daysCovered, type PlanKey } from '@/lib/plans';
import { BILLING, billingLang, fill, fmtDateTime, fmtUzs } from '@/lib/billingText';

type Wallet = {
  plan: PlanKey;
  effectivePlan: PlanKey;
  nextPlan: PlanKey | null;
  autoRenew: boolean;
  balance: number;
  paidUntil: string | null;
  usage: {
    lessons: { used: number; limit: number | null };
    tests: { used: number; limit: number | null };
    detailed: { used: number; limit: number; resetsAt: string | null };
  };
  ledger: { id: number; kind: string; amount: number; balanceAfter: number; plan: string | null; createdAt: string }[];
};

/** Profile card: current plan, balance (UZS), today's usage, plan switch and the latest transactions. */
export default function WalletCard() {
  const lang = billingLang(useLocale());
  const t = BILLING[lang];
  const { user, refresh } = useUser();
  const [w, setW] = useState<Wallet | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, ok } = await api<Wallet>('/api/wallet');
    if (ok && data) setW(data);
  }, []);

  useEffect(() => {
    if (user) void load();
  }, [user?.id, load]); // eslint-disable-line react-hooks/exhaustive-deps

  async function choose(plan: PlanKey) {
    if (busy) return;
    setBusy(true);
    await api('/api/wallet/plan', { method: 'POST', json: { plan } });
    await Promise.all([load(), refresh()]);
    setBusy(false);
  }

  if (!user || !w) return null;

  const active = w.effectivePlan !== 'free';
  const chosen = w.plan; // plan the balance is charged for
  const cover = chosen !== 'free' ? daysCovered(w.balance, chosen) : 0;
  const meter = (used: number, limit: number | null) => (limit === null ? t.unlimited : `${used} / ${limit}`);

  return (
    <section className="card mt-4 overflow-hidden p-0">
      <div className="bg-gradient-to-r from-brand-purple to-brand-blue px-4 py-3 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-extrabold uppercase tracking-wide text-white/80">{t.walletTitle}</div>
          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-black">{t.plan[w.effectivePlan]}</span>
        </div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span className="text-4xl font-black leading-none">{fmtUzs(w.balance)}</span>
          <span className="text-sm font-bold text-white/80">{t.sum}</span>
        </div>
      </div>

      <div className="space-y-3 p-4 text-sm font-bold text-ink/75">
        {/* status line */}
        {active ? (
          <div className="text-brand-green">✅ {fill(t.activeUntil, { until: fmtDateTime(w.paidUntil, lang) })}</div>
        ) : chosen !== 'free' ? (
          <div className="text-amber-600">⏳ {t.needTopup}</div>
        ) : (
          <div>{t.onFree}</div>
        )}
        {chosen !== 'free' && cover > 0 && <div className="text-ink/60">{fill(t.covers, { n: cover })}</div>}
        {chosen !== 'free' && (
          <div className="text-[12.5px] text-ink/50">
            {w.autoRenew ? t.autoRenew : t.renewOff}
            {w.nextPlan && w.nextPlan !== chosen && <> · {fill(t.switchAtRenewal, { plan: t.plan[w.nextPlan] })}</>}
          </div>
        )}

        <Link href="/checkout" className="btn-primary w-full text-base">
          {t.topup}
        </Link>

        {/* plan switch */}
        <div className="grid grid-cols-2 gap-2">
          {(['pro', 'pro_plus'] as PlanKey[]).map((p) => {
            const on = (w.nextPlan ?? chosen) === p && w.autoRenew;
            return (
              <button
                key={p}
                type="button"
                disabled={busy}
                onClick={() => choose(p)}
                className={`rounded-2xl border-2 px-2 py-2 text-center transition disabled:opacity-50 ${
                  on ? 'border-brand-purple bg-brand-purple/[0.07]' : 'border-ink/10 hover:border-ink/25'
                }`}
              >
                <div className="font-black text-ink">{t.plan[p]}</div>
                <div className="text-[11px] font-bold text-ink/55">
                  {fmtUzs(PLANS[p].price)} {t.sum} / {t.perDay}
                </div>
              </button>
            );
          })}
        </div>
        {chosen !== 'free' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => choose(w.autoRenew ? 'free' : chosen)}
            className="w-full text-center text-[13px] font-extrabold text-ink/55 underline-offset-2 hover:underline disabled:opacity-50"
          >
            {w.autoRenew ? t.stopRenew : t.resumeRenew}
          </button>
        )}

        {/* today's usage */}
        <div className="rounded-2xl bg-ink/[0.04] p-3">
          <div className="mb-1.5 text-xs font-extrabold uppercase tracking-wide text-ink/45">{t.usageToday}</div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Meter label={t.lessons} value={meter(w.usage.lessons.used, w.usage.lessons.limit)} />
            <Meter label={t.tests} value={meter(w.usage.tests.used, w.usage.tests.limit)} />
            <Meter label={t.detailed} value={meter(w.usage.detailed.used, w.usage.detailed.limit)} />
          </div>
        </div>

        {/* recent wallet activity */}
        <div>
          <div className="mb-1 text-xs font-extrabold uppercase tracking-wide text-ink/45">{t.history}</div>
          {w.ledger.length === 0 ? (
            <div className="text-[13px] text-ink/45">{t.noHistory}</div>
          ) : (
            <ul className="divide-y divide-ink/10">
              {w.ledger.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 py-1.5 text-[13px]">
                  <span className="min-w-0 truncate">
                    {t.kind[r.kind] ?? r.kind}
                    {r.plan ? ` · ${t.plan[r.plan as PlanKey] ?? r.plan}` : ''}
                    <span className="ml-1.5 text-[11px] text-ink/40">{fmtDateTime(r.createdAt, lang)}</span>
                  </span>
                  <span className={`shrink-0 font-black ${r.amount >= 0 ? 'text-brand-green' : 'text-ink/70'}`}>
                    {r.amount >= 0 ? '+' : '−'}
                    {fmtUzs(Math.abs(r.amount))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function Meter({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[15px] font-black text-ink">{value}</div>
      <div className="text-[11px] font-bold text-ink/50">{label}</div>
    </div>
  );
}
