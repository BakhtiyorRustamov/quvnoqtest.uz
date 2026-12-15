'use client';

import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';

export default function AIMascotButton() {
  const router = useRouter();
  const t = useTranslations('dashboard');

  return (
    <motion.button
      onClick={() => router.push('/ai')}
      whileHover={{ scale: 1.07 }}
      whileTap={{ scale: 0.93 }}
      aria-label={t('aiTutor')}
      title={t('aiTutor')}
      className="fixed bottom-3 right-3 z-40 flex flex-col items-center bg-transparent border-none focus-visible:outline-brand-blue"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/md-notebook.webp"
        alt=""
        className="h-16 w-16 sm:h-24 sm:w-24 rounded-2xl object-cover object-[60%_center] animate-floaty select-none shadow-lg"
        draggable={false}
      />
      <span className="mt-0.5 whitespace-nowrap rounded-full bg-white/90 text-brand-blue text-[10px] sm:text-[11px] font-bold px-2 py-0.5 shadow">
        {t('aiTutor')}
      </span>
    </motion.button>
  );
}
