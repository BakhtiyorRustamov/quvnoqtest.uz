import 'server-only';
import { chat } from '@/lib/lab/llm';
import { tutorText, uzTutor } from './tutorText';
import { groqKey, groqModels } from '@/lib/lab/server';
import { BOARD_TOOLS_DOC, LAB_LANG, checkPlan, extractJson, type DrawOp } from '@/lib/lab/plan';

/** Mufassal uses a fresh board and narration for each step, followed by a chat question. */
export type AiBoardStep = { say: string; next: string; draw: DrawOp[]; clear: true };
export type AiBoardLesson = { title: string; steps: AiBoardStep[]; followUp: string };

/** Board generation needs Groq (it runs on Groq's free models). */
export const aiBoardConfigured = () => !!groqKey();

export async function aiBoardModels(): Promise<string[]> {
  const live = await groqModels();
  return ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'].filter(id => live.includes(id));
}

const NEXT_DEFAULT: Record<string, string[]> = {
  uz: ['Xoʻsh, keyin-chi?', 'Qanday qilib?', 'Tushundim!', 'Davom etamiz!', 'Yana-chi?', 'Zoʻr!'],
  ru: ['А дальше?', 'Как это?', 'Понятно!', 'Продолжим!', 'А ещё?', 'Здорово!'],
  en: ['And then?', 'How so?', 'Got it!', 'Go on!', 'What else?', 'Great!']
};
const MIN_BOARD_STEPS = 5;
export const MAX_BOARD_STEPS = 6;

function systemPrompt(lang: string, grade: number): string {
  return `You are a friendly teacher inside MoviyDaftar.uz, a learning app for schoolchildren in Uzbekistan. Explain ONE student question on a whiteboard in ${MIN_BOARD_STEPS} to ${MAX_BOARD_STEPS} distinct parts. The student is in grade ${grade}.
Reply with ONE JSON object only (no markdown, nothing after it), in this exact shape:
{ "title": string, "steps": [ { "say": string, "next": string, "draw": [ DrawOp, ... ] }, ${MIN_BOARD_STEPS} to ${MAX_BOARD_STEPS} items ], "followUp": string }

${BOARD_TOOLS_DOC}

THE PARTS — each part is drawn on a fresh, empty board:
1. Everyday hook: a familiar situation from a child's everyday life (home, school, bazaar, phone, sport, cooking) that shows the idea. Draw that situation itself: at least one "icon" of the real object plus boxes/text with its numbers. No formula and no abstract diagram yet.
2. Explanation: the idea or rule itself, clearly, with the key formula, diagram or picture.
3. Set up the student's question: show what is known, what to find, and why the rule applies.
4. Work through the solution or a concrete example. Show the reasoning and give a clear answer.
5. Check the answer visually or contrast it with a common mistake. Explain why the check works.
6. Optional: apply the idea to a different situation if it adds insight. Never repeat a part just to fill space.

RULES:
- Every part starts with a {"t":"title","text":"…"} op: a short heading for that part (2–4 words, no "Step 1" numbering). Then 2–6 more ops that show exactly what "say" says.
- "say": 2–3 short, warm, simple sentences shown under the board and also read aloud by a voice, so write them as natural speech. Digits and symbols are fine.
- "next": the reply button the student taps to go on: 1–4 lively, curious words, different in each part, no emoji (e.g. "Xoʻsh, keyin-chi?", "Qanday hisoblanadi?", "Tushundim!").
- "followUp": ONE short question that checks the student understood this explanation and can be answered in one line.
- Use real, correct facts and correct maths; numbers on the board, in "say" and in the example must agree.
- If the question comes with a test question as context, explain the idea behind it and walk through it; do not just name the correct option.
- Only school subjects and learning. Keep everything safe and suitable for children. If the message is not a learning question, still return the JSON, with a friendly ${MIN_BOARD_STEPS}-part mini lesson on how to ask a school question.
- Write "title", "say", "next", "followUp" and all board text in ${LAB_LANG[lang] ?? LAB_LANG.uz}.`;
}

/** Turn a model reply into a lesson (throws if unusable). */
function buildLesson(raw: string, lang: string): AiBoardLesson {
  const json = JSON.parse(JSON.stringify(extractJson(raw)), (_key, value) =>
    typeof value === 'string' ? tutorText(value) : value) as Record<string, unknown>;
  const { plan } = checkPlan(json);
  if (!plan || plan.steps.length < MIN_BOARD_STEPS) throw new Error('too few parts');
  const rawSteps = (Array.isArray(json.steps) ? json.steps : []) as Record<string, unknown>[];
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const steps = plan.steps.slice(0, MAX_BOARD_STEPS).map((s, i) => ({
    say: s.say,
    next: str(rawSteps[i]?.next, 32) || (NEXT_DEFAULT[lang] ?? NEXT_DEFAULT.uz)[i],
    draw: s.draw,
    clear: true as const
  }));
  if (steps.some((s) => !s.say || !s.draw.some((op) => op.t !== 'title'))) {
    throw new Error('missing narration or drawing');
  }
  return { title: plan.title, steps, followUp: str(json.followUp, 240) };
}

export async function makeAiBoard(opts: { question: string; context?: string; lang: string; grade: number; voice?: boolean }) {
  const models = await aiBoardModels();
  const user = [
    opts.context ? `Test question context (what the student got wrong):\n${opts.context.slice(0, 900)}\n` : '',
    `Student's question: ${opts.question.slice(0, 500)}`,
    opts.voice
      ? `(The student spoke this question; automatic speech recognition may have misheard some words. Work out the intended school question. If you had to guess a lot, start part 1's "say" with one short sentence saying what you understood.)`
      : ''
  ].join('\n');
  const system = systemPrompt(opts.lang, opts.grade) + (opts.lang === 'uz' ? '\n' + uzTutor + ' JSON shaklini saqlang.' : '');
  let tokens = 0;
  const errors: string[] = [];
  for (const model of models) {
    const r = await chat({
      provider: 'groq',
      model,
      system,
      user,
      json: true,
      maxTokens: 5200,
      temperature: 0.4,
      // Qwen 3 thinks out loud by default; the board needs the answer only
      extra: { reasoning_effort: /qwen/i.test(model) ? 'none' : 'low' }
    });
    if (!r.ok) {
      errors.push(`${model}: ${r.error}`);
      continue;
    }
    tokens += r.usage.input + r.usage.output;
    try {
      return { lesson: buildLesson(r.raw, opts.lang), model, tokens, errors };
    } catch (e) {
      errors.push(`${model}: ${(e as Error).message}`);
    }
  }
  throw Object.assign(new Error(errors.join(' | ') || 'no board model available'), { tokens });
}
