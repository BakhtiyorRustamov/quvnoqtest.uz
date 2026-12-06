/**
 * Strings for the plans / balance / limits UI (uz · ru · en).
 * Kept in one local dictionary (like AppSidebar / BoardExplainer) so the pricing
 * page, checkout, profile card and limit screens share the same wording.
 * Numbers come from src/lib/plans.ts — never hard-code a price or a limit here.
 */
import { MAX_TOPUP, MIN_TOPUP, PLANS, type PlanKey } from '@/lib/plans';

export type BillingLang = 'uz' | 'ru' | 'en';

export function billingLang(locale: string): BillingLang {
  return locale === 'ru' || locale === 'en' ? locale : 'uz';
}

export function fmtUzs(n: number): string {
  return new Intl.NumberFormat('ru-RU').format(Math.round(n));
}

export function fmtDateTime(iso: string | null | undefined, lang: BillingLang): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(lang === 'uz' ? 'uz-UZ' : lang === 'ru' ? 'ru-RU' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}

type Dict = {
  plan: Record<PlanKey, string>;
  sum: string;
  perDay: string;
  // plan features
  lessonsLimited: string;
  lessonsUnlimited: string;
  testsLimited: string;
  testsUnlimited: string;
  detailedPerDay: string;
  detailedPerDays: string;
  everythingElse: string;
  // pricing page
  upgradeTitle: string;
  upgradeSub: string;
  currentPlan: string;
  choose: string;
  free: string;
  topup: string;
  // checkout
  checkoutTitle: string;
  stepPlan: string;
  planOnlyBalance: string;
  stepAmount: string;
  customAmount: string;
  errAmount: string;
  coversDays: string;
  stepTransfer: string;
  stepReceipt: string;
  afterNote: string;
  successTitle: string;
  successBalance: string;
  successActive: string;
  successNoPlan: string;
  // profile wallet card
  walletTitle: string;
  balance: string;
  activeUntil: string;
  onFree: string;
  covers: string;
  needTopup: string;
  autoRenew: string;
  stopRenew: string;
  resumeRenew: string;
  renewOff: string;
  switchAtRenewal: string;
  usageToday: string;
  lessons: string;
  tests: string;
  detailed: string;
  unlimited: string;
  history: string;
  noHistory: string;
  kind: Record<string, string>;
  // limit screen
  limitTitle: string;
  lessonsLimitBody: string;
  testsLimitBody: string;
  resetsAt: string;
  seePlans: string;
  back: string;
};

export const BILLING: Record<BillingLang, Dict> = {
  uz: {
    plan: { free: 'Bepul', pro: 'Pro', pro_plus: 'Pro Plus' },
    sum: 'soʻm',
    perDay: 'kuniga',
    lessonsLimited: 'Kuniga {n} ta dars',
    lessonsUnlimited: 'Cheksiz darslar',
    testsLimited: 'Kuniga {n} ta mock test',
    testsUnlimited: 'Cheksiz mock testlar',
    detailedPerDay: 'Kuniga {n} ta «Mufassal» tushuntirish',
    detailedPerDays: '{d} kunda {n} ta «Mufassal» tushuntirish',
    everythingElse: 'Qolgan hammasi cheksiz',
    upgradeTitle: 'Tarifni tanlang 🚀',
    upgradeSub: 'Balansni toʻldiring — tarif narxi har kuni balansdan yechiladi.',
    currentPlan: 'Joriy tarif',
    choose: 'Tanlash',
    free: 'Bepul',
    topup: 'Balansni toʻldirish',
    checkoutTitle: 'Balansni toʻldirish',
    stepPlan: 'Tarifni tanlang',
    planOnlyBalance: 'Faqat balans',
    stepAmount: 'Summani tanlang',
    customAmount: 'Boshqa summa',
    errAmount: 'Summa {min} dan {max} soʻmgacha boʻlishi kerak.',
    coversDays: '≈ {n} kun {plan}',
    stepTransfer: 'Kartaga {amount} soʻm oʻtkazing',
    stepReceipt: 'Chek rasmini yuklang',
    afterNote: 'Chek tekshirilgach balans darhol toʻldiriladi. Qoldiq yoʻqolmaydi.',
    successTitle: 'Balans toʻldirildi!',
    successBalance: 'Balansingiz: {balance} soʻm.',
    successActive: '{plan} tarifi {until} gacha faol.',
    successNoPlan: 'Tarifni profil sahifasida yoqing.',
    walletTitle: 'Obuna va balans',
    balance: 'Balans',
    activeUntil: 'Faol: {until} gacha',
    onFree: 'Hozir Bepul tarifdasiz',
    covers: 'Balans ≈ {n} kunga yetadi',
    needTopup: 'Tarifni ishga tushirish uchun balansni toʻldiring',
    autoRenew: 'Har 24 soatda balansdan avtomatik yechiladi',
    stopRenew: 'Avto-yechishni toʻxtatish',
    resumeRenew: 'Avto-yechishni yoqish',
    renewOff: 'Avto-yechish oʻchirilgan',
    switchAtRenewal: 'Keyingi yechishda {plan} tarifiga oʻtiladi',
    usageToday: 'Bugungi foydalanish',
    lessons: 'Darslar',
    tests: 'Testlar',
    detailed: 'Mufassal',
    unlimited: 'cheksiz',
    history: 'Soʻnggi operatsiyalar',
    noHistory: 'Hali operatsiya yoʻq',
    kind: { topup: 'Toʻldirish', charge: 'Kunlik yechim', clawback: 'Qaytarib olindi', adjust: 'Tuzatish' },
    limitTitle: 'Bugungi limit tugadi',
    lessonsLimitBody: 'Bepul tarifda kuniga {n} ta dars ochiladi.',
    testsLimitBody: 'Bepul tarifda kuniga {n} ta mock test ishlanadi.',
    resetsAt: 'Limit {time} da yangilanadi.',
    seePlans: 'Tariflarni koʻrish',
    back: 'Orqaga'
  },
  ru: {
    plan: { free: 'Бесплатно', pro: 'Pro', pro_plus: 'Pro Plus' },
    sum: 'сум',
    perDay: 'в день',
    lessonsLimited: '{n} уроков в день',
    lessonsUnlimited: 'Безлимитные уроки',
    testsLimited: '{n} пробных теста в день',
    testsUnlimited: 'Безлимитные пробные тесты',
    detailedPerDay: '{n} объяснений «Подробно» в день',
    detailedPerDays: '{n} объяснения «Подробно» за {d} дня',
    everythingElse: 'Всё остальное без ограничений',
    upgradeTitle: 'Выберите тариф 🚀',
    upgradeSub: 'Пополните баланс — стоимость тарифа списывается с баланса каждый день.',
    currentPlan: 'Текущий тариф',
    choose: 'Выбрать',
    free: 'Бесплатно',
    topup: 'Пополнить баланс',
    checkoutTitle: 'Пополнение баланса',
    stepPlan: 'Выберите тариф',
    planOnlyBalance: 'Только баланс',
    stepAmount: 'Выберите сумму',
    customAmount: 'Другая сумма',
    errAmount: 'Сумма должна быть от {min} до {max} сум.',
    coversDays: '≈ {n} дн. {plan}',
    stepTransfer: 'Переведите {amount} сум на карту',
    stepReceipt: 'Загрузите фото чека',
    afterNote: 'После проверки чека баланс пополнится сразу. Остаток не сгорает.',
    successTitle: 'Баланс пополнен!',
    successBalance: 'Ваш баланс: {balance} сум.',
    successActive: 'Тариф {plan} активен до {until}.',
    successNoPlan: 'Включите тариф на странице профиля.',
    walletTitle: 'Подписка и баланс',
    balance: 'Баланс',
    activeUntil: 'Активен до {until}',
    onFree: 'Сейчас у вас бесплатный тариф',
    covers: 'Баланса хватит ≈ на {n} дн.',
    needTopup: 'Пополните баланс, чтобы запустить тариф',
    autoRenew: 'Каждые 24 часа списывается с баланса автоматически',
    stopRenew: 'Отключить автосписание',
    resumeRenew: 'Включить автосписание',
    renewOff: 'Автосписание отключено',
    switchAtRenewal: 'При следующем списании переход на тариф {plan}',
    usageToday: 'Использовано сегодня',
    lessons: 'Уроки',
    tests: 'Тесты',
    detailed: 'Подробно',
    unlimited: 'безлимит',
    history: 'Последние операции',
    noHistory: 'Операций пока нет',
    kind: { topup: 'Пополнение', charge: 'Ежедневное списание', clawback: 'Возврат средств', adjust: 'Корректировка' },
    limitTitle: 'Лимит на сегодня исчерпан',
    lessonsLimitBody: 'На бесплатном тарифе доступно {n} уроков в день.',
    testsLimitBody: 'На бесплатном тарифе доступно {n} пробных теста в день.',
    resetsAt: 'Лимит обновится {time}.',
    seePlans: 'Смотреть тарифы',
    back: 'Назад'
  },
  en: {
    plan: { free: 'Free', pro: 'Pro', pro_plus: 'Pro Plus' },
    sum: 'UZS',
    perDay: 'per day',
    lessonsLimited: '{n} lessons a day',
    lessonsUnlimited: 'Unlimited lessons',
    testsLimited: '{n} mock tests a day',
    testsUnlimited: 'Unlimited mock tests',
    detailedPerDay: '{n} “Detailed” explanations a day',
    detailedPerDays: '{n} “Detailed” explanations every {d} days',
    everythingElse: 'Everything else unlimited',
    upgradeTitle: 'Choose your plan 🚀',
    upgradeSub: 'Top up your balance — the plan price is taken from it once a day.',
    currentPlan: 'Current plan',
    choose: 'Choose',
    free: 'Free',
    topup: 'Top up balance',
    checkoutTitle: 'Top up balance',
    stepPlan: 'Choose a plan',
    planOnlyBalance: 'Balance only',
    stepAmount: 'Choose an amount',
    customAmount: 'Other amount',
    errAmount: 'The amount must be between {min} and {max} UZS.',
    coversDays: '≈ {n} days of {plan}',
    stepTransfer: 'Transfer {amount} UZS to the card',
    stepReceipt: 'Upload the receipt picture',
    afterNote: 'Your balance is topped up as soon as the receipt is checked. Leftover money is never lost.',
    successTitle: 'Balance topped up!',
    successBalance: 'Your balance: {balance} UZS.',
    successActive: '{plan} is active until {until}.',
    successNoPlan: 'Switch on a plan on your profile page.',
    walletTitle: 'Plan & balance',
    balance: 'Balance',
    activeUntil: 'Active until {until}',
    onFree: 'You are on the Free plan',
    covers: 'Balance covers ≈ {n} days',
    needTopup: 'Top up your balance to start the plan',
    autoRenew: 'Charged from your balance automatically every 24 hours',
    stopRenew: 'Stop auto-charging',
    resumeRenew: 'Turn auto-charging on',
    renewOff: 'Auto-charging is off',
    switchAtRenewal: 'Switches to {plan} at the next charge',
    usageToday: 'Used today',
    lessons: 'Lessons',
    tests: 'Tests',
    detailed: 'Detailed',
    unlimited: 'unlimited',
    history: 'Recent activity',
    noHistory: 'No activity yet',
    kind: { topup: 'Top-up', charge: 'Daily charge', clawback: 'Reversed', adjust: 'Adjustment' },
    limitTitle: 'Today’s limit is used up',
    lessonsLimitBody: 'The Free plan opens {n} lessons a day.',
    testsLimitBody: 'The Free plan allows {n} mock tests a day.',
    resetsAt: 'The limit resets at {time}.',
    seePlans: 'See plans',
    back: 'Back'
  }
};

export function fill(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

/** Human-readable feature list for a plan, generated from the PLANS config. */
export function planFeatures(plan: PlanKey, lang: BillingLang): string[] {
  const d = PLANS[plan];
  const t = BILLING[lang];
  const detailed =
    d.detailed.windowDays <= 1
      ? fill(t.detailedPerDay, { n: d.detailed.limit })
      : fill(t.detailedPerDays, { n: d.detailed.limit, d: d.detailed.windowDays });
  return [
    d.lessonsPerDay === null ? t.lessonsUnlimited : fill(t.lessonsLimited, { n: d.lessonsPerDay }),
    d.testsPerDay === null ? t.testsUnlimited : fill(t.testsLimited, { n: d.testsPerDay }),
    detailed,
    t.everythingElse
  ];
}

export { MIN_TOPUP, MAX_TOPUP };
