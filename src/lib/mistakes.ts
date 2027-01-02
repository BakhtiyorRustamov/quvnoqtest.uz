import type { PracticeQuestion } from '@/content/g11/board/types';
import type { G11Question } from '@/content/g11/diagnostic';
type Entry = {id:string; practice?:PracticeQuestion; exam?:G11Question; lang?:'uz'|'en'|'ru'|'kaa'};
export type Card=Entry & {stage:number; due:number};
const key=(account:string)=>'md:mistakes:1:'+account;
export function cards(account:string):Card[]{
  try {
    const arr=JSON.parse(localStorage.getItem(key(account))||'[]');
    return Array.isArray(arr)?arr:[];
  } catch {return [];}
}
function save(account:string,items:Card[]){
  try {localStorage.setItem(key(account),JSON.stringify(items.slice(0,150)));} catch {}
}
const day=86400000;
export function remember(account:string,entries:Entry[]){
  const old=cards(account);
  const fresh=entries.filter(e=>!old.some(x=>x.id===e.id)).map(e=>({...e,stage:0,due:Date.now()+day}));
  if(fresh.length)save(account,[...fresh,...old]);
}
export function retry(account:string,id:string,ok:boolean){
  const items=cards(account);
  const c=items.find(x=>x.id===id);
  if(!c || (ok && c.due>Date.now()))return;
  c.stage=ok?c.stage+1:0;
  c.due=c.stage>=3?Number.MAX_SAFE_INTEGER:Date.now()+[1,3,7][c.stage]*day;
  save(account,items);
}
