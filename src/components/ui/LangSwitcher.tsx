'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { LOCALES, LOCALE_LABELS, type Locale } from '@/lib/i18n-config';
import { setLocaleCookie, api } from '@/lib/client';
import { useUser } from '@/components/providers/UserProvider';

/** Toggle-style language graphics (flag + switch sign) cropped from the source
 *  artwork — public/flags (transparent PNGs, so they sit directly on whatever
 *  background the page has). No text labels on the button. */
const FLAG: Record<Locale, string> = {
  uz: '/flags/uz.png',
  ru: '/flags/ru.png',
  en: '/flags/en.png'
};

/**
 * Language switcher — shows the CURRENT language as a flag/switch graphic. Tapping
 * it expands a popover with all three (UZ default). Choosing one sets the locale
 * cookie + user record and refreshes.
 */
export default function LangSwitcher({
  className = '',
  align = 'right',
  openUp = false,
  imgClassName = 'h-9'
}: {
  className?: string;
  align?: 'left' | 'right';
  /** open the popover above the button instead of below (for controls near the bottom of the screen) */
  openUp?: boolean;
  /** size of the current-language graphic (default h-9) */
  imgClassName?: string;
}) {
  const locale = (useLocale() as Locale) || 'uz';
  const router = useRouter();
  const { user } = useUser();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  function choose(l: Locale) {
    setOpen(false);
    if (l === locale) return;
    setLocaleCookie(l);
    if (user) api('/api/me', { method: 'PATCH', json: { locale: l } });
    router.refresh();
  }

  return (
    <div ref={ref} className={`relative shrink-0 ${className}`}>
      {/* current language graphic — the button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Language: ${LOCALE_LABELS[locale]}`}
        className="block rounded-2xl transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-blue/40"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={FLAG[locale]}
          alt=""
          height={36}
          style={{ aspectRatio: '207 / 88' }}
          className={`${imgClassName} w-auto max-w-none select-none object-contain transition duration-150 hover:brightness-110`}
          draggable={false}
        />
      </button>

      {/* popover with all three language graphics — roomy, not squished.
          Dark glass (matches the sidebar / landing), never a white card. */}
      {open && (
        <ul
          role="listbox"
          className={`absolute ${align === 'left' ? 'left-0' : 'right-0'} z-50 ${openUp ? 'bottom-full mb-2' : 'mt-2'} flex w-max flex-col gap-2 rounded-2xl border border-[#2BC4D6]/40 bg-[#141a2e] p-2.5 shadow-2xl`}
        >
          {LOCALES.map((l) => (
            <li key={l}>
              <button
                type="button"
                role="option"
                aria-selected={l === locale}
                aria-label={LOCALE_LABELS[l]}
                onClick={() => choose(l)}
                className={`block rounded-xl border-2 p-1.5 transition-colors ${
                  l === locale ? 'border-[#38D6E6] bg-white/10' : 'border-transparent hover:bg-white/10'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={FLAG[l]} alt="" height={44} style={{ aspectRatio: '207 / 88' }} className="block h-11 w-auto max-w-none object-contain" draggable={false} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
