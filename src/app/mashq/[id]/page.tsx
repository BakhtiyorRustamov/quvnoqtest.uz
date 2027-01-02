import { notFound } from 'next/navigation';
import { sbAdmin } from '@/lib/supabaseAdmin';
export const dynamic = 'force-dynamic';
export default async function Exercise({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if(!/^[a-f0-9-]{36}$/.test(id)) notFound();
  const {data}=await sbAdmin().from('social_videos').select('payload').eq('id',id).not('youtube_id','is',null).maybeSingle();
  const p=data?.payload;
  if(!p?.lesson?.steps || typeof p.kids!=='boolean') notFound();
  return <main className="mx-auto max-w-xl space-y-6 px-5 py-12 text-ink">
    <a href="/" className="font-black text-sky-700">MoviyDaftar.uz</a>
    <h1 className="text-2xl font-black">{p.question}</h1>
    <textarea aria-label="Javob" placeholder="Avval o‘zingiz urinib ko‘ring…" className="w-full rounded-xl border p-4" rows={4}/>
    <details className="card space-y-4 p-5"><summary className="cursor-pointer font-bold">Yechimni ko‘rish</summary>
      {p.lesson.steps.map((s:{say:string},i:number)=><p key={i}>{i+1}. {s.say}</p>)}
      <strong>{p.lesson.followUp}</strong>
    </details>
    <a className="block font-bold text-sky-700" href="/ai">SI yordamchidan so‘rash →</a>
  </main>;
}
