'use client';

import { PLANS, type PlanKey } from '@/lib/plans';
import { BILLING, fmtUzs, planFeatures, type BillingLang } from '@/lib/billingText';

const ACCENT: Record<PlanKey, string> = {
  free: 'from-ink/10 to-ink/5',
  pro: 'from-brand-blue/25 to-brand-blue/5',
  pro_plus: 'from-brand-orange/30 to-brand-magenta/10'
};

/**
 * The three plans side by side (stacked on phones). `selected` highlights one
 * (checkout), `current` marks the user's active plan; `onChoose` makes the
 * paid cards clickable.
 */
export default function PlanCards({
  lang,
  current,
  selected,
  onChoose,
  ctaLabel
}: {
  lang: BillingLang;
  current?: PlanKey;
  selected?: PlanKey;
  onChoose?: (plan: PlanKey) => void;
  ctaLabel?: string;
}) {
  const t = BILLING[lang];
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {(['free', 'pro', 'pro_plus'] as PlanKey[]).map((p) => {
        const price = PLANS[p].price;
        const isSel = selected === p;
        const clickable = !!onChoose && p !== 'free';
        return (
          <div
            key={p}
            onClick={clickable ? () => onChoose!(p) : undefined}
            className={`relative rounded-3xl border-2 bg-gradient-to-b p-4 text-left transition ${ACCENT[p]} ${
              isSel ? 'border-brand-purple shadow-card' : 'border-ink/10'
            } ${clickable ? 'cursor-pointer hover:border-ink/30' : ''}`}
          >
            {current === p && (
              <span className="absolute -top-2.5 right-3 rounded-full bg-brand-green px-2.5 py-0.5 text-[11px] font-black text-white">
                {t.currentPlan}
              </span>
            )}
            <div className="text-lg font-black text-ink">{t.plan[p]}</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-brand-purple">{price === 0 ? '0' : fmtUzs(price)}</span>
              <span className="text-[12px] font-bold text-ink/55">
                {t.sum} {price > 0 ? `/ ${t.perDay}` : ''}
              </span>
            </div>
            <ul className="mt-3 space-y-1.5 text-[13px] font-bold text-ink/75">
              {planFeatures(p, lang).map((f, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-brand-green text-[10px] font-black text-white">✓</span>
                  {f}
                </li>
              ))}
            </ul>
            {ctaLabel && clickable && (
              <div
                className={`mt-4 rounded-xl py-2 text-center text-sm font-black ${
                  isSel ? 'bg-brand-purple text-white' : 'bg-ink/[0.07] text-ink'
                }`}
              >
                {ctaLabel}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
