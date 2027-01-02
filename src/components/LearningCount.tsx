'use client';
import {usePathname} from 'next/navigation';
import {useEffect,useState} from 'react';
export function count(label:string){
  if(navigator.doNotTrack==='1')return;
  try{
    const key='md:count:'+label;
    if(sessionStorage.getItem(key))return;
    sessionStorage.setItem(key,'1');
    void fetch('/api/learning-count',{method:'POST',body:label,credentials:'omit',referrerPolicy:'no-referrer',keepalive:true}).catch(()=>{});
  }catch{}
}
export default function LearningCount(){
  const path=usePathname();
  useEffect(()=>{
    if(!path||/^\/(admin|record|lab)/.test(path))return;
    count('Entry');
    if(new URLSearchParams(location.search).get('from')==='youtube'||/\/(www\.|m\.)?youtube\.com\//.test(document.referrer)) count('YouTube');
    if(path.startsWith('/lesson/'))count('Lesson opened');
    if(path==='/ai')count('AI notebook');
  },[path]);
  return null;
}
export function Goal(){
  const [done,setDone]=useState(false);
  return <section className="card p-4">
    {done?'Rahmat!':<><h2 className="mb-3 font-bold">Bugun nima uchun keldingiz? (ixtiyoriy)</h2>
    {['Testga tayyorlanish','Uy vazifasi','Mavzuni tushunish'].map((v,i)=><button key={v} className="m-1 rounded-full bg-sky-50 px-3 py-2 text-sm font-bold text-sky-800" onClick={()=>{count(['Test preparation','Homework','Understand a topic'][i]);setDone(true)}}>{v}</button>)}</>}
  </section>;
}
