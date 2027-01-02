import { sbAdmin } from '@/lib/supabaseAdmin';
import { Goal } from '@/components/LearningCount';
export const dynamic='force-dynamic';
export const metadata={title:'YouTube darslari va mashqlar | MoviyDaftar'};
const originals=[
  ['Trigonometrik tenglamalar','[0, 2π] oraliqda tg x = 1 tenglamaning nechta ildizi bor?','Ikkita. tg x ning davri π. Ildizlar π/4 va 5π/4.'],
  ['a · b = 36','a va b natural sonlar. 2a + b ning eng kichik qiymatini toping.','2a + b ≥ 2√72 ≈ 16,97. Natija butun son, demak kamida 17. a = 4 va b = 9 bo‘lsa, 2 · 4 + 9 = 17.'],
  ['x · y = 24','x va y natural sonlar. 2x + y ning eng kichik qiymatini toping.','2x + y ≥ 2√48 ≈ 13,86. Natija butun son, demak kamida 14. x = 3 va y = 8 bo‘lsa, 2 · 3 + 8 = 14.']
];
export default async function Practice(){
  const {data}=await sbAdmin().from('social_videos').select('id,payload').not('youtube_id','is',null).order('created_at',{ascending:false}).limit(100);
  return <main className="mx-auto max-w-xl space-y-4 px-4 py-10 text-ink">
    <a href="/" className="font-black text-sky-700">MoviyDaftar.uz</a>
    <h1 className="text-3xl font-black">Videodagi mashqni toping</h1>
    {data?.filter(x=>typeof x.payload.kids==='boolean').map(x=><a key={x.id} className="card block p-5 font-bold text-sky-800" href={x.payload.href?x.payload.href+'?from=youtube#practice':'/mashq/'+x.id}>{x.payload.question} →</a>)}
    {originals.map(([name,question,answer],i)=><article className="card space-y-3 p-5" key={name} id={'q'+(i+1)}>
      <h2 className="text-xl font-black">{name}</h2><p>{question}</p>
      <details><summary className="cursor-pointer font-bold text-sky-700">Yechimni ko‘rish</summary><p className="mt-2">{answer}</p></details>
    </article>)}
    <Goal/>
    <a className="block font-bold text-sky-700" href="/dashboard/g11-matematika">11-sinf matematika →</a>
  </main>;
}
