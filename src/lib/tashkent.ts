/** Asia/Tashkent is UTC+5 with no DST — the AI daily-limit reset timezone (FR-AI-8). */
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function tashkentToday(): string {
  return new Date(Date.now() + TASHKENT_OFFSET_MS).toISOString().slice(0, 10);
}

/** Start (00:00 Tashkent) of the current Tashkent day, as a UTC Date. */
export function tashkentDayStart(): Date {
  return new Date(Math.floor((Date.now() + TASHKENT_OFFSET_MS) / DAY_MS) * DAY_MS - TASHKENT_OFFSET_MS);
}

/** Start of the next Tashkent day (when per-day limits reset), as a UTC Date. */
export function tashkentNextDayStart(): Date {
  return new Date(tashkentDayStart().getTime() + DAY_MS);
}
