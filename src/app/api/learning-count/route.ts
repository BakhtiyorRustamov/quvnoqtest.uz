import { sbAdmin } from '@/lib/supabaseAdmin';
const labels=['Entry','YouTube','Lesson opened','Practice opened','First answer','AI notebook','Test preparation','Homework','Understand a topic'];
export async function POST(req:Request){
  if(req.headers.get('origin')!=='https://www.moviydaftar.uz'||Number(req.headers.get('content-length'))>64)return new Response(null,{status:403});
  const label=await req.text();
  if(!labels.includes(label))return new Response(null,{status:400});
  const {error}=await sbAdmin().rpc('count_learning_event',{label});
  return new Response(null,{status:error?503:204});
}
