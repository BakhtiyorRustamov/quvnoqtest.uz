'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocale, useTranslations } from 'next-intl';
import BackBar from '@/components/ui/BackBar';
import { useUser } from '@/components/providers/UserProvider';
import { useSound } from '@/components/providers/SoundProvider';
import { bigCelebration } from '@/lib/confetti';
import { CARDS, CARD_HOLDER, MAX_UPLOAD_BYTES } from '@/lib/pricing';
import { MAX_TOPUP, MIN_TOPUP, PLANS, TOPUP_PRESETS, daysCovered, isPlanKey, type PlanKey } from '@/lib/plans';
import { BILLING, billingLang, fill, fmtDateTime, fmtUzs } from '@/lib/billingText';
import ContactButton from '@/components/ui/ContactButton';

/**
 * Checkout: top up the balance by manual card transfer + receipt upload (there
 * is no payment gateway).
 *
 * The user picks a plan and an amount (2 000 / 5 000 / 10 000 / 50 000 or any
 * amount), transfers it to one of the cards and uploads the screenshot their
 * banking app produced. The balance is credited immediately once the automated
 * plausibility check passes and the plan is charged from it every 24 hours.
 * Receipts are spot-checked later in the admin panel, where a bad payment can be
 * clawed back.
 */

type Step = 'form' | 'sending' | 'done';
type PlanChoice = PlanKey; // 'free' here means "balance only, no plan"

export default function CheckoutPage() {
  const t = useTranslations('checkout');
  const lang = billingLang(useLocale());
  const bt = BILLING[lang];
  const router = useRouter();
  const { user, submitReceipt, redeemPromo } = useUser();
  const { play } = useSound();

  const [plan, setPlan] = useState<PlanChoice>('pro');
  const [amount, setAmount] = useState<number>(PLANS.pro.price);
  const [custom, setCustom] = useState('');
  const [card, setCard] = useState<string>('humo');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('form');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const [promoOpen, setPromoOpen] = useState(false);
  const [promo, setPromo] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  // start from the plan in the link (?plan=pro_plus) or the plan the user already has
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('plan');
    const initial: PlanChoice | null = isPlanKey(fromUrl) ? fromUrl : user?.plan && user.plan !== 'free' ? user.plan : null;
    if (initial) {
      setPlan(initial);
      setAmount((a) => Math.max(a, PLANS[initial].price));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.plan]);

  const amountOk = amount >= MIN_TOPUP && amount <= MAX_TOPUP && Number.isInteger(amount);

  function choosePlan(p: PlanChoice) {
    setPlan(p);
    // never leave a preset that cannot even pay for one day of the chosen plan
    if (!custom) setAmount((a) => Math.max(a, PLANS[p].price));
  }

  function choosePreset(n: number) {
    setCustom('');
    setAmount(n);
  }

  function onCustom(v: string) {
    const digits = v.replace(/\D/g, '').slice(0, 7);
    setCustom(digits);
    setAmount(digits ? Number(digits) : 0);
  }

  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text.replace(/\s/g, ''));
      setCopied(key);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      /* clipboard blocked — the number is visible on screen anyway */
    }
  }

  function pick(f: File | null) {
    setError(null);
    if (!f) return;
    if (f.size > MAX_UPLOAD_BYTES) return setError(t('errTooLarge'));
    setFile(f);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(f.type.startsWith('image/') ? URL.createObjectURL(f) : null);
  }

  function celebrate() {
    play('win');
    bigCelebration();
    setStep('done');
    setTimeout(() => router.push('/profile'), 3600);
  }

  async function send() {
    if (!file || step === 'sending') return;
    if (!amountOk) return setError(fill(bt.errAmount, { min: fmtUzs(MIN_TOPUP), max: fmtUzs(MAX_TOPUP) }));
    setStep('sending');
    setError(null);

    const res = await submitReceipt(file, card, {
      amount,
      plan: plan === 'free' ? undefined : plan,
      promo: promoCode || undefined
    });
    if (res.ok) return celebrate();

    setStep('form');
    const map: Record<string, string> = {
      not_a_receipt: t('errNotReceipt'),
      duplicate: t('errDuplicate'),
      rate_limited: t('errTooMany'),
      file_too_large: t('errTooLarge'),
      no_file: t('errNoFile'),
      account_disabled: t('errDisabled'),
      no_user: t('errNoUser'),
      bad_amount: fill(bt.errAmount, { min: fmtUzs(MIN_TOPUP), max: fmtUzs(MAX_TOPUP) }),
      not_configured: t('errServer'),
      server_error: t('errServer')
    };
    setError(map[res.error ?? ''] ?? t('errServer'));
  }

  async function applyPromo() {
    if (!promo.trim() || promoBusy) return;
    setPromoBusy(true);
    setError(null);
    const res = await redeemPromo(promo);
    setPromoBusy(false);
    if (!res.ok) {
      setError(res.error === 'already_redeemed' ? t('errPromoUsed') : t('errPromoInvalid'));
      return;
    }

    setPromoCode(promo.trim().toUpperCase());
    setPromoMessage(res.message ?? t('promoOfferAccepted'));
    setPromo('');
    setPromoOpen(false);
  }

  /* ----------------------------- success screen ---------------------------- */
  if (step === 'done') {
    const active = user?.isPaid && user.paidUntil;
    const shown = user?.effectivePlan ?? 'free';
    return (
      <main className="min-h-screen flex flex-col">
        <BackBar backHref="/dashboard" />
        <div className="flex-1 grid place-items-center px-4 py-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="card max-w-md w-full p-8 text-center"
          >
            <div className="text-6xl" aria-hidden>
              🎉
            </div>
            <h1 className="font-black text-ink text-3xl mt-3">{bt.successTitle}</h1>
            <p className="font-bold text-ink/70 mt-2">{fill(bt.successBalance, { balance: fmtUzs(user?.balance ?? amount) })}</p>
            <p className="font-bold text-ink/60 mt-1">
              {active
                ? fill(bt.successActive, { plan: bt.plan[shown], until: fmtDateTime(user!.paidUntil, lang) })
                : bt.successNoPlan}
            </p>
            <div className="mt-5 rounded-2xl bg-brand-green/10 border border-brand-green/25 px-4 py-3 text-sm font-bold text-ink/70">
              🔎 {t('reviewNote')}
            </div>
            <div className="mt-5 flex justify-center">
              <ContactButton />
            </div>
          </motion.div>
        </div>
      </main>
    );
  }

  /* -------------------------------- main form ------------------------------ */
  const showPlan = plan === 'free' ? PLANS.pro : PLANS[plan];
  const cover = plan === 'free' ? 0 : daysCovered(amount, plan);
  return (
    <main className="min-h-screen flex flex-col">
      <BackBar backHref="/upgrade" />
      <div className="flex-1 grid place-items-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="card max-w-md w-full p-6 sm:p-7"
        >
          <h1 className="font-black text-ink text-3xl text-center">💳 {bt.checkoutTitle}</h1>
          {user && (
            <p className="mt-2 text-center text-sm font-extrabold text-ink/60">
              {bt.balance}: <span className="text-brand-purple">{fmtUzs(user.balance ?? 0)} {bt.sum}</span>
            </p>
          )}

          {/* step 1 — plan */}
          <StepLabel n={1} text={bt.stepPlan} />
          <div className="grid grid-cols-3 gap-2">
            {(['pro', 'pro_plus', 'free'] as PlanChoice[]).map((p) => {
              const active = plan === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => choosePlan(p)}
                  className={`rounded-2xl border-2 px-2 py-2.5 text-center transition ${
                    active ? 'border-brand-purple bg-brand-purple/[0.06]' : 'border-ink/10 hover:border-ink/25'
                  }`}
                >
                  <div className="text-[15px] font-black text-ink">{p === 'free' ? bt.planOnlyBalance : bt.plan[p]}</div>
                  {p !== 'free' && (
                    <div className="text-[11px] font-bold text-ink/55">
                      {fmtUzs(PLANS[p].price)} {bt.sum} / {bt.perDay}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* step 2 — amount */}
          <StepLabel n={2} text={bt.stepAmount} />
          <div className="grid grid-cols-2 gap-2">
            {TOPUP_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => choosePreset(n)}
                className={`rounded-2xl border-2 px-3 py-3 text-center font-black transition ${
                  !custom && amount === n ? 'border-brand-purple bg-brand-purple/[0.06] text-brand-purple' : 'border-ink/10 text-ink hover:border-ink/25'
                }`}
              >
                {fmtUzs(n)} <span className="text-[12px] font-bold text-ink/50">{bt.sum}</span>
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input
              value={custom ? fmtUzs(Number(custom)) : ''}
              onChange={(e) => onCustom(e.target.value)}
              inputMode="numeric"
              placeholder={bt.customAmount}
              aria-label={bt.customAmount}
              className={`min-w-0 flex-1 rounded-2xl border-2 bg-white px-4 py-3 font-black text-ink outline-none focus:border-brand-purple ${
                custom ? 'border-brand-purple' : 'border-ink/10'
              }`}
            />
            <span className="shrink-0 font-bold text-ink/50">{bt.sum}</span>
          </div>
          {custom && !amountOk && (
            <p className="mt-1.5 text-[12.5px] font-bold text-red-600">{fill(bt.errAmount, { min: fmtUzs(MIN_TOPUP), max: fmtUzs(MAX_TOPUP) })}</p>
          )}
          {plan !== 'free' && amountOk && cover > 0 && (
            <p className="mt-2 text-[13px] font-extrabold text-brand-green">{fill(bt.coversDays, { n: cover, plan: bt.plan[plan] })}</p>
          )}
          <p className="mt-1 text-[12px] font-bold text-ink/45">
            {showPlan && plan !== 'free' ? fill(bt.autoRenew, {}) : ''}
          </p>

          {/* step 3 — transfer */}
          <StepLabel n={3} text={fill(bt.stepTransfer, { amount: amountOk ? fmtUzs(amount) : '…' })} />

          <div className="space-y-2.5">
            {CARDS.map((c) => {
              const active = card === c.key;
              return (
                <div
                  key={c.key}
                  onClick={() => setCard(c.key)}
                  className={`rounded-2xl border-2 p-3.5 cursor-pointer transition ${
                    active ? 'border-brand-purple bg-brand-purple/[0.06]' : 'border-ink/10 hover:border-ink/25'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`shrink-0 w-5 h-5 rounded-full border-2 grid place-items-center ${
                        active ? 'border-brand-purple' : 'border-ink/25'
                      }`}
                      aria-hidden
                    >
                      {active && <span className="w-2.5 h-2.5 rounded-full bg-brand-purple" />}
                    </span>
                    <span className="font-extrabold text-ink">
                      {c.emoji} {c.label}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2 pl-7">
                    <code className="font-black text-ink tracking-wide text-[15px] sm:text-base">{c.number}</code>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        copy(c.number, c.key);
                      }}
                      className="ml-auto shrink-0 text-xs font-black px-2.5 py-1.5 rounded-lg bg-ink/[0.07] hover:bg-ink/[0.12] transition"
                    >
                      {copied === c.key ? `✓ ${t('copied')}` : t('copy')}
                    </button>
                  </div>
                </div>
              );
            })}
            <p className="text-[13px] font-bold text-ink/50 pl-1">
              {t('holder')}: <span className="text-ink/75">{CARD_HOLDER}</span>
            </p>
          </div>

          {/* step 4 — receipt */}
          <StepLabel n={4} text={bt.stepReceipt} />

          {promoMessage && (
            <div className="mb-4 rounded-2xl border border-brand-purple/30 bg-brand-purple/10 px-4 py-3 text-[13px] font-black text-brand-purple">
              {promoMessage}
            </div>
          )}

          <input
            ref={inputRef}
            type="file"
            className="hidden"
            onChange={(e) => pick(e.target.files?.[0] ?? null)}
          />

          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pick(e.dataTransfer.files?.[0] ?? null);
            }}
            className={`rounded-2xl border-2 border-dashed p-5 text-center cursor-pointer transition ${
              dragging
                ? 'border-brand-purple bg-brand-purple/10'
                : file
                  ? 'border-brand-green bg-brand-green/[0.06]'
                  : 'border-ink/20 hover:border-ink/35'
            }`}
          >
            {preview ? (
              <div className="flex items-center gap-3 text-left">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview}
                  alt=""
                  className="w-16 h-16 rounded-xl object-cover border border-ink/10 shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-extrabold text-ink truncate">{file?.name}</div>
                  <div className="text-[12px] font-bold text-ink/50">
                    {((file?.size ?? 0) / 1024).toFixed(0)} KB — {t('tapToChange')}
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="text-4xl" aria-hidden>
                  🧾
                </div>
                <div className="font-extrabold text-ink mt-1.5">{t('dropTitle')}</div>
                <div className="text-[13px] font-bold text-ink/50 mt-0.5">{t('dropHint')}</div>
              </>
            )}
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-3 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-[13px] font-bold text-red-700"
              >
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            onClick={send}
            disabled={!file || !amountOk || step === 'sending'}
            whileHover={file && amountOk ? { scale: 1.02 } : undefined}
            whileTap={file && amountOk ? { scale: 0.98 } : undefined}
            className="btn-primary w-full text-xl py-4 mt-5 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {step === 'sending' ? `${t('checking')}…` : t('submit')}
          </motion.button>

          <p className="text-center text-[12.5px] font-bold text-ink/45 mt-3 leading-relaxed">{bt.afterNote}</p>

          {/* if a transfer or receipt goes wrong, reaching a human must be one tap away */}
          <div className="mt-5">
            <ContactButton variant="card" />
          </div>

          {/* promo code */}
          <div className="mt-5 rounded-2xl border-2 border-brand-purple/25 bg-gradient-to-r from-brand-purple/8 to-brand-purple/14 p-3.5">
            <div className="mb-2 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-black uppercase tracking-[0.14em] text-brand-purple/80">Promo</div>
                <div className="text-[14px] font-extrabold text-ink">{t('promoOfferTitle')}</div>
              </div>
              {!promoOpen && !promoCode && (
                <button
                  onClick={() => setPromoOpen(true)}
                  className="shrink-0 rounded-xl bg-brand-purple px-3 py-1.5 text-[12px] font-black text-white"
                >
                  {t('promoToggle')}
                </button>
              )}
            </div>

            {promoOpen ? (
              <div className="flex gap-2">
                <input
                  value={promo}
                  onChange={(e) => setPromo(e.target.value.toUpperCase())}
                  placeholder={t('promoPlaceholder')}
                  maxLength={32}
                  className="flex-1 min-w-0 rounded-xl border-2 border-ink/15 bg-white px-3 py-2.5 font-black tracking-wider text-ink outline-none focus:border-brand-purple"
                />
                <button
                  onClick={applyPromo}
                  disabled={promoBusy}
                  className="shrink-0 rounded-xl bg-ink px-4 py-2.5 text-white font-black disabled:opacity-50"
                >
                  {promoBusy ? '…' : t('promoApply')}
                </button>
              </div>
            ) : promoCode ? (
              <div className="rounded-xl border border-brand-purple/30 bg-white/70 px-3 py-2 text-[12px] font-bold text-ink/80">
                {t('promoApplied')}: <span className="font-black tracking-wider">{promoCode}</span>
              </div>
            ) : (
              <div className="text-[12px] font-bold text-ink/60">{t('promoOfferBody')}</div>
            )}
          </div>
        </motion.div>
      </div>
    </main>
  );
}

function StepLabel({ n, text }: { n: number; text: string }) {
  return (
    <div className="flex items-center gap-2 mt-6 mb-2.5">
      <span className="shrink-0 w-6 h-6 rounded-full bg-ink text-white grid place-items-center text-xs font-black">
        {n}
      </span>
      <span className="font-extrabold text-ink">{text}</span>
    </div>
  );
}
