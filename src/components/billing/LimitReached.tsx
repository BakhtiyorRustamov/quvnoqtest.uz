'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { PLANS } from '@/lib/plans';
import { BILLING, billingLang, fill, fmtDateTime } from '@/lib/billingText';
import type { QuotaInfo } from './useQuota';

/** Shown instead of a lesson / mock test when today's limit for the user's plan is used up. */
export default function LimitReached({ kind, info, backHref }: { kind: 'lesson' | 'test'; info: QuotaInfo | null; backHref?: string }) {
  const lang = billingLang(useLocale());
  const t = BILLING[lang];
  const router = useRouter();
  const n = kind === 'lesson' ? PLANS.free.lessonsPerDay : PLANS.free.testsPerDay;

  return (
    <main className="min-h-screen grid place-items-center px-4 py-10">
      <div className="card w-full max-w-md p-7 text-center">
        <div className="text-6xl" aria-hidden>
          ⏳
        </div>
        <h1 className="mt-3 text-2xl font-black text-ink">{t.limitTitle}</h1>
        <p className="mt-2 font-bold text-ink/65">{fill(kind === 'lesson' ? t.lessonsLimitBody : t.testsLimitBody, { n: info?.limit ?? n ?? '' })}</p>
        {info?.resetAt && <p className="mt-1 font-bold text-ink/50">{fill(t.resetsAt, { time: fmtDateTime(info.resetAt, lang) })}</p>}
        <div className="mt-6 grid gap-2.5">
          <Link href="/upgrade" className="btn-primary w-full text-lg">
            {t.seePlans} →
          </Link>
          <button onClick={() => (backHref ? router.push(backHref) : router.back())} className="btn-ghost w-full">
            {t.back}
          </button>
        </div>
      </div>
    </main>
  );
}
