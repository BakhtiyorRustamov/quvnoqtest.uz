'use client';

import { useEffect, useRef, useState } from 'react';
import Mistakes from './Mistakes';
import ScratchNotebook from '../g11/ScratchNotebook';
import QuestionSketchpad from '../g11/QuestionSketchpad';
import { Trash2 } from 'lucide-react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useLocale, useTranslations } from 'next-intl';
import BackBar from '@/components/ui/BackBar';
import { api } from '@/lib/client';
import { MdMark } from '@/components/brand/MoviyDaftarLogo';
import { BOARD_TEXT, BoardMessage, boardErrorText, chatTurns, requestBoard, voiceHint, type ChatMsg } from './BoardExplainer';
import MicButton from './MicButton';
import { useUser } from '@/components/providers/UserProvider';

type Thread = { id: string; title: string; messages: ChatMsg[]; replyMode: boolean };
type Usage = { messages: number; tokens: number };
const LIMITS = { messages: 100, tokens: 100000 };

/** AI tutor chat (SRS §6.9): usage display, pre-send limit gating UI, friendly errors. */
export default function AiChat({ accountId }: { accountId: string }) {
  const [tab,setTab]=useState(0);
  const paper=useRef<HTMLDivElement>(null);
  const t = useTranslations('ai');
  const tc = useTranslations('common');
  const locale = useLocale();
  const tb = BOARD_TEXT[locale] ?? BOARD_TEXT.uz;
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const { user } = useUser();
  // the text in the box came from the microphone (the tutor reads it charitably)
  const [voice, setVoice] = useState(false);
  const [micStatus, setMicStatus] = useState<string | null>(null);
  // after a board's follow-up question the box is for answering: one send button
  const [replyMode, setReplyMode] = useState(false);
  const [input, setInput] = useState('');
  const [usage, setUsage] = useState<Usage>({ messages: 0, tokens: 0 });
  const [limits, setLimits] = useState(LIMITS);
  const [configured, setConfigured] = useState(true);
  const [limitHit, setLimitHit] = useState(false);
  const [freeTrial, setFreeTrial] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const storageKey = 'moviydaftar:ai:1:' + accountId;
  const [threads, setThreads] = useState<Thread[]>([]);
  const [current, setCurrent] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [archived, setArchived] = useState<number[]>([]);
  const threadRef = useRef('');
  const copy = locale === 'ru' ? ['История', 'Новый чат', 'Удалить', 'Только в этом браузере', 'Не удалось сохранить чат', 'Открыть объяснение', 'Удалить этот чат?'] :
    locale === 'en' ? ['History', 'New chat', 'Delete', 'Only in this browser', 'Could not save chat', 'Open explanation', 'Delete this chat?'] :
    ['Suhbatlar', 'Yangi suhbat', 'Oʻchirish', 'Faqat shu brauzerda saqlanadi', 'Suhbat saqlanmadi', 'Tushuntirishni ochish', 'Bu suhbat oʻchirilsinmi?'];
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) setThreads(saved.filter(x => typeof x?.id === 'string' && typeof x.title === 'string' && Array.isArray(x.messages)).slice(0, 30));
    } catch { setStorageError(true); }
    threadRef.current = crypto.randomUUID();
    setCurrent(threadRef.current);
    setLoaded(true);
  }, [storageKey]);
  useEffect(() => {
    if (!loaded || !current || !msgs.length) return;
    const first = msgs.find(m => m.role === 'user');
    if (!first || first.role !== 'user') return;
    const thread = { id: current, title: first.content.slice(0, 75), messages: msgs.filter(m => m.role !== 'board' || m.state === 'ready'), replyMode };
    setThreads(old => [thread, ...old.filter(x => x.id !== current)].slice(0, 30));
  }, [msgs, replyMode, current, loaded]);
  const initialRead = useRef(true);
  useEffect(() => {
    if (!loaded) return;
    if (initialRead.current) { initialRead.current = false; return; }
    try { localStorage.setItem(storageKey, JSON.stringify(threads)); setStorageError(false); }
    catch { setStorageError(true); }
  }, [threads, storageKey, loaded]);

  function selectChat(thread?: Thread) {
    threadRef.current = thread?.id ?? crypto.randomUUID();
    setCurrent(threadRef.current);
    const messages = thread?.messages ?? [];
    setArchived(messages.flatMap(m => m.role === 'board' ? [m.id] : []));
    setMsgs(messages);
    setReplyMode(!!thread?.replyMode);
    setRelated([]);
    setInput('');
    setVoice(false);
    setMicStatus(null);
    setError(null);
    setDrawer(false);
  }
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api('/api/ai').then(({ data }) => {
      if (!data) return;
      setConfigured(data.configured);
      setFreeTrial(!!data.freeTrial);
      setUsage(data.usage ?? { messages: 0, tokens: 0 });
      setLimits(data.limits ?? LIMITS);
      if ((data.usage?.messages ?? 0) >= (data.limits?.messages ?? 5)) setLimitHit(true);
      if ((data.usage?.tokens ?? 0) >= (data.limits?.tokens ?? 1000)) setLimitHit(true);
    });
  }, []);

  // a new board scrolls itself into view; everything else scrolls to the bottom
  const last = msgs[msgs.length - 1];
  useEffect(() => {
    if (last?.role === 'board') return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [msgs.length, busy]); // eslint-disable-line react-hooks/exhaustive-deps
  // site lessons that match each question, shown under the answer (both brief and detailed modes)
  const [related, setRelated] = useState<{ after: number; items: { title: string; subject: string; label: string; href: string }[] }[]>([]);
  const findLessons = (q: string, after: number, thread = threadRef.current) =>
    api<{ lessons: { title: string; subject: string; label: string; href: string }[] }>(`/api/ai/lessons?q=${encodeURIComponent(q)}`).then(({ data }) => {
      if (thread === threadRef.current && data?.lessons?.length) setRelated((r) => [...r, { after, items: data.lessons }]);
    });
  const hasBoard = msgs.some((m) => m.role === 'board');
  const boardBusy = msgs.some((m) => m.role === 'board' && m.state === 'loading');

  /** "Explain on the board": a short board lesson inside the chat; its follow-up question continues the chat. */
  async function explain() {
    const text = input.trim();
    if (!text || busy || boardBusy || limitHit || !configured) return;
    setError(null);
    setInput('');
    const spoken = voice;
    setVoice(false);
    const id = Date.now();
    setMsgs((m) => [...m, { role: 'user', content: text }, { role: 'board', id, question: text, state: 'loading' }]);
    void findLessons(text, msgs.length + 1);
    const { ok, status, data } = await requestBoard(text, undefined, spoken);
    const update = (patch: Partial<Extract<ChatMsg, { role: 'board' }>>) =>
      setMsgs((m) => m.map((x) => (x.role === 'board' && x.id === id ? { ...x, ...patch } : x)));
    if (ok && data?.lesson) {
      update({ state: 'ready', lesson: data.lesson });
    } else {
      update({ state: 'error', error: boardErrorText(tb, { status, data }, locale) });
      // only the shared AI budget locks the whole chat; a Mufassal limit blocks just Mufassal
      if (status === 429 && data?.error !== 'limit_detailed') setLimitHit(true);
    }
  }

  function boardDone(id: number) {
    const b = msgs.find((m) => m.role === 'board' && m.id === id);
    const q = b && b.role === 'board' ? b.lesson?.followUp : '';
    if (q) {
      setMsgs((m) => [...m, { role: 'assistant', content: q }]);
      setReplyMode(true);
    }
  }

  async function send() {
    const text = input.trim();
    if (!text || busy || boardBusy || limitHit || !configured) return;
    setError(null);
    setInput('');
    const history = chatTurns(msgs).slice(-4);
    const spoken = voice;
    setVoice(false);
    setMsgs((m) => [...m, { role: 'user', content: text }]);
    setBusy(true);
    const { ok, status, data } = await api('/api/ai', { method: 'POST', json: { message: text, history, voice: spoken } });
    setBusy(false);
    if (ok && data?.reply) {
      setMsgs((m) => [...m, { role: 'assistant', content: data.reply }]);
      void findLessons(text, msgs.length + 1);
      setUsage(data.usage);
      if (data.usage.messages >= limits.messages || data.usage.tokens >= limits.tokens - 60) setLimitHit(true);
    } else if (status === 429) {
      setLimitHit(true);
      if (data?.usage) setUsage(data.usage);
    } else if (status === 501) {
      setConfigured(false);
    } else {
      setError(t('error'));
    }
  }

  const pct = (a: number, b: number) => Math.min(100, Math.round((a / b) * 100));

  return (
    <main className="min-h-screen flex flex-col">
      <BackBar />
      <nav className="mx-auto my-3 flex max-w-full flex-wrap justify-center gap-1 rounded-3xl bg-slate-100 p-1">
        {(locale==='ru'?['Чат','Рисование','Ошибки']:locale==='en'?['AI chat','Drawing','Mistakes']:['SI suhbat','Chizmalar','Xatolar']).map((label,i)=>
          <button key={i} aria-pressed={tab===i} onClick={()=>setTab(i)} className={'rounded-full px-4 py-2 text-sm font-black '+(tab===i?'bg-sky-700 text-white shadow':'text-slate-700')}>{label}</button>)}
      </nav>
      {tab===1 && <div ref={paper} className="relative mx-auto w-full max-w-2xl px-3 pb-24">
        <ScratchNotebook/><QuestionSketchpad containerRef={paper} pageKey={'notebook:'+accountId} locale={locale}/>
      </div>}
      {tab===2 && <Mistakes account={accountId} locale={locale}/>}
      <div style={{display:tab===0?'contents':'none'}}>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3 px-3 lg:flex-row lg:gap-6">
        <button className="mt-2 self-start rounded-full bg-sky-100 px-4 py-2 font-bold text-sky-900 lg:hidden" aria-expanded={drawer} onClick={() => setDrawer(!drawer)}>☰ {copy[0]}</button>
        <aside className={`card mt-3 max-h-[56vh] overflow-y-auto p-3 lg:sticky lg:top-4 lg:block lg:max-h-[85vh] lg:w-64 lg:shrink-0 lg:self-start ${drawer ? 'block' : 'hidden'}`}>
          <h2 className="mb-3 px-2 text-lg font-black text-ink">{copy[0]}</h2>
          <button disabled={!loaded || busy || boardBusy} onClick={() => selectChat()} className="w-full rounded-xl bg-sky-700 px-3 py-2.5 font-bold text-white disabled:opacity-50">＋ {copy[1]}</button>
          <ul className="mt-3 space-y-1">
            {threads.map(thread => <li key={thread.id} className={`flex items-center rounded-xl ${current === thread.id ? 'bg-sky-100' : 'hover:bg-slate-50'}`}>
              <button disabled={busy || boardBusy} title={thread.title} aria-current={current === thread.id} className="min-w-0 flex-1 truncate px-2 py-3 text-left text-sm font-bold text-ink" onClick={() => current === thread.id ? setDrawer(false) : selectChat(thread)}>{thread.title}</button>
              <button disabled={busy || boardBusy} className="shrink-0 rounded-full p-2 text-ink/60 hover:text-red-700" aria-label={copy[2] + ' ' + thread.title} onClick={() => {
                if (!window.confirm(copy[6])) return;
                if (current === thread.id) selectChat();
                setThreads(old => old.filter(x => x.id !== thread.id));
              }}><Trash2 size={16} /></button>
            </li>)}
          </ul>
          <p className="mt-3 px-2 text-xs font-semibold text-ink/60">{copy[3]}</p>
        </aside>
      <div className="mx-auto flex min-w-0 w-full max-w-2xl flex-1 flex-col pb-4">
        {storageError && <p role="alert" className="text-sm text-red-800">{copy[4]}</p>}
        <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
          <h1 className="font-black text-ink text-2xl">{t('title')}</h1>
          {/* usage vs limits (FR-AI-6) */}
          <div className="card px-3.5 py-2 text-[13px] font-extrabold text-ink/70">
            {t('usage', { m: usage.messages, mMax: limits.messages, t: usage.tokens, tMax: limits.tokens })}
            <div className="flex gap-2 mt-1.5" aria-hidden>
              <span className="h-1.5 w-20 rounded-full bg-ink/10 overflow-hidden">
                <span className="block h-full bg-brand-blue" style={{ width: `${pct(usage.messages, limits.messages)}%` }} />
              </span>
              <span className="h-1.5 w-20 rounded-full bg-ink/10 overflow-hidden">
                <span className="block h-full bg-brand-orange" style={{ width: `${pct(usage.tokens, limits.tokens)}%` }} />
              </span>
            </div>
          </div>
        </div>

        {/* chat area */}
        {/* with a board in the conversation the page scrolls instead of the box, so the board has room */}
        <div className={`card flex-1 mt-3 p-3.5 min-h-[300px] ${hasBoard ? '' : 'overflow-y-auto max-h-[58vh]'}`}>
          <Bubble role="assistant">{t('greeting')}</Bubble>
          {msgs.map((m, i) =>
            m.role === 'board' ? (
              <div key={m.id} className="my-3">
                {archived.includes(m.id)
                  ? <button className="rounded-xl bg-sky-50 p-3 text-left font-bold text-sky-900" onClick={() => setArchived(ids => ids.filter(id => id !== m.id))}>{copy[5]} · {m.lesson?.title}</button>
                  : <BoardMessage msg={m} locale={locale} onDone={() => { if (i === msgs.length - 1) boardDone(m.id); }} />}
              </div>
            ) : (
              <Bubble key={i} role={m.role}>
                {m.content}
              </Bubble>
            )
          )}
          {related.length > 0 && (
            <div className="my-3 space-y-2">
              {related.slice(-1).map((r, k) => (
                <div key={k} className="rounded-2xl border border-brand-blue/20 bg-brand-blue/[0.06] px-3.5 py-2.5">
                  <div className="text-xs font-black uppercase tracking-wide text-brand-blue">📖 {tb.lessons}</div>
                  {r.items.map((it) => (
                    <a key={it.href} href={it.href} className="mt-1 block text-[15px] font-bold text-ink underline decoration-brand-blue/30 hover:decoration-brand-blue">
                      {it.subject} · {it.label}. {it.title}
                    </a>
                  ))}
                </div>
              ))}
            </div>
          )}
          {busy && (
            <Bubble role="assistant">
              <span className="inline-flex gap-1 items-center">
                {t('thinking')}
                <motion.span animate={{ opacity: [0.2, 1, 0.2] }} transition={{ repeat: Infinity, duration: 1 }}>
                  …
                </motion.span>
              </span>
            </Bubble>
          )}
          {error && <p className="text-center text-sm font-bold text-error mt-2">{error}</p>}
          <div ref={bottomRef} />
        </div>

        {/* limit-reached / not-configured notices (FR-AI-7, NFR-6) */}
        {!configured && (
          <div className="mt-3 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 font-bold text-ink/70 text-sm">
            ⚙️ {t('notConfigured')}
          </div>
        )}
        {limitHit && configured && (
          <div className="mt-3 rounded-2xl bg-brand-magenta/10 border border-brand-magenta/30 px-4 py-3">
            <div className="font-black text-brand-magenta">
              ⏳ {freeTrial ? t('freeEndedTitle') : t('limitTitle')}
            </div>
            <div className="font-bold text-ink/60 text-sm mt-0.5">
              {freeTrial ? t('freeEndedBody') : t('limitBody')}
            </div>
            {freeTrial && (
              <Link href="/upgrade" className="btn-primary mt-3 inline-flex text-sm px-5">
                {tc('upgradeNow')}
              </Link>
            )}
          </div>
        )}

        {/* input */}
        <div className="flex flex-wrap justify-end gap-2 mt-3">
          <MicButton
            locale={locale}
            hint={() => voiceHint(msgs, `MoviyDaftar. ${user?.grade ?? ''}-sinf maktab darsi.`)}
            disabled={busy || limitHit || !configured}
            onText={(text) => {
              setInput((v) => (v.trim() ? `${v.trim()} ${text}` : text));
              setVoice(true);
            }}
            onError={setError}
            onStatus={setMicStatus}
          />
          <input
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (!e.target.value.trim()) setVoice(false);
            }}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder={micStatus ?? (replyMode ? tb.reply : t('placeholder'))}
            disabled={busy || limitHit || !configured || !!micStatus}
            className="min-w-0 flex-[1_1_240px] rounded-full border-2 border-ink/15 bg-white px-5 py-3 font-semibold text-ink focus:border-brand-blue outline-none disabled:opacity-50"
          />
          {replyMode ? (
            <>
              <button
                onClick={send}
                disabled={busy || limitHit || !configured || !input.trim()}
                aria-label={tb.send}
                title={tb.send}
                className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full bg-brand-blue text-[22px] font-black text-white shadow-[0_3px_0_rgba(0,0,0,.15)] active:translate-y-px disabled:opacity-40"
              >
                ⌲
              </button>
            </>
          ) : (
          <>
          <div className="flex w-36 flex-col items-center">
            <button
              onClick={explain}
              disabled={busy || boardBusy || limitHit || !configured || !input.trim()}
              className="w-full rounded-full border-2 border-[#c2410c] bg-[#c2410c] px-4 py-2.5 font-black text-white shadow-[0_3px_0_rgba(0,0,0,.15)] hover:bg-[#9a3412] active:translate-y-px disabled:opacity-40"
            >
              {tb.detailed}
            </button>
            <span className="mt-1 text-center text-[10.5px] font-bold leading-tight text-ink/50">{tb.detailedHint}</span>
          </div>
          <div className="flex w-36 flex-col items-center">
            <button
              onClick={send}
              disabled={busy || limitHit || !configured || !input.trim()}
              className="w-full rounded-full border-2 border-brand-blue bg-brand-blue px-4 py-2.5 font-black text-white shadow-[0_3px_0_rgba(0,0,0,.15)] active:translate-y-px disabled:opacity-40"
            >
              {tb.brief}
            </button>
            <span className="mt-1 text-center text-[10.5px] font-bold leading-tight text-ink/50">{tb.briefHint}</span>
          </div>
          </>
          )}
        </div>
        {replyMode && (
          <div className="mt-2 flex justify-center">
            <button onClick={() => setReplyMode(false)} className="rounded-full border border-ink/10 bg-white px-4 py-1.5 text-sm font-black text-ink/60 hover:text-ink">
              {tb.newQuestion}
            </button>
          </div>
        )}
      </div>
      </div>
      </div>
    </main>
  );
}

function Bubble({ role, children }: { role: 'user' | 'assistant'; children: React.ReactNode }) {
  const isUser = role === 'user';
  return (
    <div className={`flex items-end gap-2 my-2 ${isUser ? 'justify-end' : ''}`}>
      {!isUser && <MdMark className="h-8 w-8 shrink-0" />}
      <div
        className={`max-w-[80%] whitespace-pre-wrap break-words px-4 py-2.5 rounded-2xl font-semibold leading-relaxed text-[15px] ${
          isUser ? 'bg-brand-blue text-white rounded-br-md' : 'bg-ink/5 text-ink rounded-bl-md'
        }`}
      >
        {children}
      </div>
      {isUser && (
        <span className="w-8 h-8 shrink-0 rounded-full bg-brand-orange/20 grid place-items-center" aria-hidden>
          🙂
        </span>
      )}
    </div>
  );
}
