'use client';
import {useState} from 'react';
import {cards,retry} from '@/lib/mistakes';
import {pick} from '@/lib/i18n-config';
import {partCorrect} from '@/content/g11/diagnostic';
import G11Practice from '../g11/G11Practice';

export default function Mistakes({account,locale}:{account:string;locale:string}){
  const [items,setItems]=useState(()=>cards(account));
  const [id,open]=useState('');
  const [result,setResult]=useState<boolean|null>(null);
  const list=items.filter(x=>x.stage<3).sort((a,b)=>a.due-b.due);
  const c=items.find(x=>x.id===id);
  const q=c?.exam;
  function mark(ok:boolean){
    if(result!==null)return;
    retry(account,id,ok);
    setResult(ok);
  }
  return <section className="mx-auto w-full max-w-2xl space-y-3 p-4 text-ink">
    <h2 className="text-xl font-black">Xatolar daftari</h2>
    {!c ? <>
      <p className="text-sm">11-sinf mashqlari va testlaridagi xatolar shu qurilmada saqlanadi. 1, 3 va 7 kundan keyin takrorlang. Erta mashq qilish sanani o‘zgartirmaydi.</p>
      {!list.length && <p className="card p-6">Hozircha takrorlash uchun savol yo‘q.</p>}
      {list.map(x=><button className="card block w-full p-4 text-left font-bold" key={x.id} onClick={()=>open(x.id)}>
        <span className="block text-sm text-sky-700">{x.due<=Date.now()?'Bugun takrorlang':new Date(x.due).toLocaleDateString('en-GB')} · {x.stage}/3</span>
        {x.practice?.prompt || (x.exam && pick(x.exam.prompt,locale))}
      </button>)}
    </> : <>
      <button className="font-bold text-sky-700" onClick={()=>{open('');setResult(null);setItems(cards(account))}}>← Ro‘yxat</button>
      {c.practice && <G11Practice questions={[c.practice]} color="#0284c7" locale={locale} lang={c.lang} review={mark}/>}
      {q && <form className="card space-y-3 p-5" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);mark(q?.parts ? q.parts.every((p,i)=>partCorrect(String(f.get(String(i))),p.answer)):Number(f.get('choice'))===q.answerIndex)}}>
        <h3 className="font-black">{pick(q.prompt,locale)}</h3>
        {q.figure && <img alt="Masala chizmasi" className="mx-auto max-w-full" src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(q.figure)}/>}
        {q.parts?q.parts.map((p,i)=><label className="block" key={i}>{pick(p.prompt,locale)}<input required disabled={result!==null} className="block rounded border p-2" name={String(i)}/></label>):q.choices.map((a,i)=><label key={i} className="block"><input type="radio" disabled={result!==null} required name="choice" value={i}/> {pick(a,locale)}</label>)}
        {result===null?<button className="rounded-full bg-sky-700 px-5 py-2 font-bold text-white">Tekshirish</button>:<p>{result?'To‘g‘ri!':'Yana bir bor urinib ko‘ring.'} {pick(q.explanation,locale)}</p>}
      </form>}
    </>}
  </section>;
}
