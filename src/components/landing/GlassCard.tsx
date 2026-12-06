'use client';

import * as React from 'react';
import { GRADE_ICONS } from './Science';

/* A big 3D glass track card on the landing page (Boshlangʻich sinf / Yuqori sinf).
   Cursor-following tilt is driven by CSS custom properties; glow, spring-back,
   icon hover behaviour and the entrance stagger all live in globals.css. Clicking
   calls `onOpen` — the existing grade → subjects flow is preserved by the parent.
   The card shows the track name only (no grade number). */
export default function GlassCard({
  grade,
  label,
  accent,
  index,
  onOpen
}: {
  grade: number;
  label: string;
  accent: string;
  index: number;
  onOpen: (grade: number) => void;
}) {
  const { Comp, anim } = GRADE_ICONS[grade] ?? GRADE_ICONS[1];

  const onMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.setProperty('--ry', `${(x * 12).toFixed(2)}deg`);
    e.currentTarget.style.setProperty('--rx', `${(y * -12).toFixed(2)}deg`);
  };
  const reset = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.style.setProperty('--rx', '0deg');
    e.currentTarget.style.setProperty('--ry', '0deg');
  };

  return (
    <div className="card-reveal" style={{ animationDelay: `${index * 80}ms` }}>
      <button
        type="button"
        onClick={() => onOpen(grade)}
        onPointerMove={onMove}
        onPointerLeave={reset}
        aria-label={label}
        className="grade-card glass relative block aspect-[4/5] w-full overflow-hidden rounded-3xl text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/80 sm:aspect-[5/4]"
        style={{ '--card-accent': accent } as React.CSSProperties}
      >
        {/* accent wash + glow blob */}
        <span
          aria-hidden
          className="absolute inset-0"
          style={{ background: `radial-gradient(120% 120% at 50% 0%, ${accent}66, transparent 62%)` }}
        />
        <span
          aria-hidden
          className="absolute -right-8 -top-10 h-28 w-28 rounded-full blur-2xl"
          style={{ background: accent, opacity: 0.5 }}
        />

        {/* science illustration above the big track name */}
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-3 sm:gap-5">
          <span className="gc-icon h-14 w-14 text-white/90 sm:h-20 sm:w-20" data-anim={anim} aria-hidden>
            <Comp className="h-full w-full" />
          </span>
          <span className="break-words text-center font-black leading-tight text-white drop-shadow-[0_3px_0_rgba(0,0,0,0.25)] text-[clamp(19px,5vw,38px)]">
            {label}
          </span>
        </span>
      </button>
    </div>
  );
}
