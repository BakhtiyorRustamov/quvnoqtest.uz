import { isVideoWorker } from '@/lib/socialIdentity';
import { queueSchoolQuestion } from '@/lib/socialVideo';
import { after, NextRequest, NextResponse } from 'next/server';
import { getStore, isDisabled, hasSupabase } from '@/lib/store';
import { clientIp } from '@/lib/rateLimit';
import { rateLimitStrict } from '@/lib/rateLimitDb';
import { consumeQuota, refundQuota, type QuotaResult } from '@/lib/wallet';
import { aiBoardConfigured, makeAiBoard } from '@/lib/aiBoard';
import { sbAdmin, supabaseConfigured } from '@/lib/supabaseAdmin';

const isVideoKey = (req: NextRequest) => !!process.env.VIDEO_SECRET && req.headers.get('x-video-key') === process.env.VIDEO_SECRET;

/** Keep every Mufassal answer as a video candidate (reviewed before anything is posted). */
function queueVideo(question: string, lesson: unknown, lang: string, model: string) {
  if (!supabaseConfigured()) return;
  return sbAdmin().from('board_videos').insert({ question, lesson, lang, model }).then(({ error }) => error && console.error('[board-video-queue]', error.message));
}

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * AI tutor "explain on the board" (Mufassal). Same user and rate-limit rules as
 * /api/ai; the plan quota (see src/lib/plans.ts) is what limits how many a user gets.
 */
export async function POST(req: NextRequest) {
  if (isVideoKey(req) || await isVideoWorker(req)) {
    const b = await req.json().catch(() => ({}));
    const q = String(b.question ?? '').trim().slice(0, 500);
    if (!q) return NextResponse.json({ error: 'empty' }, { status: 400 });
    const lang = ['uz', 'ru', 'en'].includes(b.lang) ? b.lang : 'uz';
    try {
      const { lesson, model } = await makeAiBoard({ question: q, lang, grade: 11 });
      return NextResponse.json({ lesson, model });
    } catch (e) {
      return NextResponse.json({ error: (e as Error).message }, { status: 502 });
    }
  }
  const store = getStore();
  const user = await store.getCurrent();
  if (!user) return NextResponse.json({ error: 'no_user' }, { status: 401 });
  if (isDisabled(user)) return NextResponse.json({ error: 'account_disabled' }, { status: 403 });
  if (!aiBoardConfigured()) return NextResponse.json({ error: 'not_configured' }, { status: 501 });
  if (!(await rateLimitStrict(`aiboard:${clientIp(req)}`, 15, 3600))) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  const question = String(body.question ?? '').trim().slice(0, 500);
  const context = typeof body.context === 'string' ? body.context.slice(0, 900) : undefined;
  if (!question) return NextResponse.json({ error: 'empty' }, { status: 400 });

  // Mufassal quota (Free: 2 per 3 days · Pro: 2/day · Pro Plus: 100/day). Fails
  // closed: an unmetered board is the most expensive thing on the site.
  let slot: QuotaResult | null = null;
  if (hasSupabase()) {
    try {
      slot = await consumeQuota(user, 'detailed');
    } catch (e) {
      console.error('[ai-board] quota check failed', (e as Error).message);
      return NextResponse.json({ error: 'quota_unavailable' }, { status: 503 });
    }
    if (!slot.allowed) {
      return NextResponse.json(
        { error: 'limit_detailed', plan: slot.plan, limit: slot.limit, used: slot.used, resetAt: slot.resetAt },
        { status: 429 }
      );
    }
  }

  const lang = ['uz', 'ru', 'en'].includes(user.locale) ? user.locale : 'uz';
  try {
    const { lesson, model, tokens, errors } = await makeAiBoard({ question, context, lang, grade: user.grade || 11, voice: body.voice === true });
    after(async () => {
      await Promise.all([queueVideo(question, lesson, lang, model), queueSchoolQuestion(question, lang)]);
    });
    console.log(JSON.stringify({ evt: 'ai_board', user: user.publicId, plan: slot?.plan, model, tokens, failed: errors }));
    return NextResponse.json({
      lesson,
      model,
      ...(process.env.NODE_ENV === 'development' && errors.length && { failed: errors }),
      quota: slot && { plan: slot.plan, limit: slot.limit, used: slot.used }
    });
  } catch (e) {
    // the user got nothing, so the slot is given back
    await refundQuota(slot?.eventId ?? null);
    console.error('[ai-board] failed', (e as Error).message);
    return NextResponse.json({ error: 'upstream' }, { status: 502 });
  }
}
