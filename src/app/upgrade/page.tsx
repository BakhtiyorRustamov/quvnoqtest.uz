'use client';

import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useLocale } from 'next-intl';
import BackBar from '@/components/ui/BackBar';
import PlanCards from '@/components/billing/PlanCards';
import { useUser } from '@/components/providers/UserProvider';
import { BILLING, billingLang, fmtDateTime, fmtUzs } from '@/lib/billingText';
import type { PlanKey } from '@/lib/plans';

/** Plans page: Free / Pro / Pro Plus. Picking a paid plan goes to the balance top-up. */
export default function UpgradePage() {
  const lang = billingLang(useLocale());
  const t = BILLING[lang];
  const router = useRouter();
  const { user } = useUser();
  const current = user?.effectivePlan ?? 'free';

  return (
    <main className="min-h-screen flex flex-col">
      <BackBar />
      <div className="flex-1 px-4 py-6">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-3xl text-center">
          <h1 className="font-black text-ink text-3xl">{t.upgradeTitle}</h1>
          <p className="mt-1 font-bold text-ink/60">{t.upgradeSub}</p>

          {user && (
            <div className="mx-auto mt-4 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl bg-brand-purple/10 px-4 py-2 text-sm font-extrabold text-ink">
              <span>
                {t.balance}: <b className="text-brand-purple">{fmtUzs(user.balance ?? 0)} {t.sum}</b>
              </span>
              {user.isPaid && user.paidUntil && <span className="text-ink/60">{t.activeUntil.replace('{until}', fmtDateTime(user.paidUntil, lang))}</span>}
            </div>
          )}

          <div className="mt-6">
            <PlanCards
              lang={lang}
              current={current}
              selected={user?.plan && user.plan !== 'free' ? user.plan : undefined}
              ctaLabel={t.choose}
              onChoose={(p: PlanKey) => router.push(`/checkout?plan=${p}`)}
            />
          </div>

          <button onClick={() => router.push('/checkout')} className="btn-primary mx-auto mt-6 w-full max-w-sm text-xl">
            {t.topup} →
          </button>
        </motion.div>
      </div>
    </main>
  );
}
