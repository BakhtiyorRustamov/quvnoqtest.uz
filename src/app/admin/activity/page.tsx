import { isAdmin } from '@/lib/admin';
import { sbAdmin } from '@/lib/supabaseAdmin';
import { redirect } from 'next/navigation';
export const dynamic='force-dynamic';
export default async function Activity(){
  if(!await isAdmin()) redirect('/admin/login');
  const db=sbAdmin();
  const since=new Date(Date.now()-30*86400000).toISOString();
  const [people,usage,tests,progress]=await Promise.all([
    db.from('users').select('id,public_id,grade,locale,created_at').order('created_at',{ascending:false}).limit(500),
    db.from('usage_events').select('user_id,kind,item_key,created_at').gte('created_at',since).order('created_at',{ascending:false}).limit(1000),
    db.from('quiz_attempts').select('user_id,topic_key,score,created_at').gte('created_at',since).order('created_at',{ascending:false}).limit(1000),
    db.from('progress').select('user_id,topic_key,completed_at').gte('completed_at',since).order('completed_at',{ascending:false}).limit(1000)
  ]);
  const events=[
    ...(usage.data||[]).map(x=>({id:x.user_id,time:x.created_at,text:['lesson','test','quiz'].includes(x.kind)?x.kind+' · '+x.item_key:x.kind})),
    ...(tests.data||[]).map(x=>({id:x.user_id,time:x.created_at,text:'Quiz · '+x.topic_key+' · score '+x.score})),
    ...(progress.data||[]).map(x=>({id:x.user_id,time:x.completed_at,text:'Completed · '+x.topic_key}))
  ].sort((a,b)=>b.time.localeCompare(a.time));
  const rows=(people.data||[]).map(u=>({...u,history:events.filter(x=>x.id===u.id)})).sort((a,b)=>(b.history[0]?.time||b.created_at).localeCompare(a.history[0]?.time||a.created_at));
  const stamp=(s:string)=>new Date(s).toLocaleString('en-GB',{timeZone:'Asia/Tashkent'});
  return <main className="mx-auto max-w-3xl space-y-4 p-6 text-slate-800">
    <a href="/admin">← Admin</a><h1 className="text-2xl font-black">Learning activity · 30 days</h1>
    <p>{rows.filter(r=>r.history.length).length} active accounts · {rows.filter(r=>r.created_at>=since).length} new accounts</p>
    <p className="text-sm">Tashkent time. Latest 500 accounts and 1,000 records per source. Lesson access counts once per day. It does not measure watch time.</p>
    {[people,usage,tests,progress].some(r=>r.error) && <p role="alert">Some records could not be loaded.</p>}
    {rows.map(r=><details key={r.id} className="card p-4">
      <summary className="cursor-pointer font-bold">{r.public_id} · Grade {r.grade} · {r.locale} · {r.history.length} events · {stamp(r.history[0]?.time||r.created_at)}</summary>
      <p className="my-2">Joined {stamp(r.created_at)}</p>
      {r.history.map((x,i)=><p key={i} className="border-t py-2 text-sm">{stamp(x.time)} · {x.text}</p>)}
    </details>)}
  </main>;
}
