import { sbAdmin } from '@/lib/supabaseAdmin';
import { account, activeAccounts, googleToken, graph, instagramIssue, youtubeVisibility } from '@/lib/socialAccounts';
import { isVideoWorker } from '@/lib/socialIdentity';

export const maxDuration = 60;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function POST(req: Request) {
  if (!(await isVideoWorker(req))) return json({}, 403);
  const db = sbAdmin();
  const bucket = db.storage.from('social-renders');
  try {
    const { action, id, lease, meta, bytes, container, result, reason } = await req.json();
    if (action === 'checkConnections') {
      const platforms = await activeAccounts();
      const { data } = await db.from('social_videos').select('youtube_id').not('youtube_id','is',null)
        .order('created_at', { ascending: false }).limit(8);
      const visibility = await youtubeVisibility((data ?? []).map(row => String(row.youtube_id)));
      const ig = platforms.includes('instagram') ? await account('instagram') : null;
      const issue = ig && 'pageToken' in ig ? await instagramIssue(ig) : 'Disconnected';
      // Only non-identifying status values go into deployment logs.
      console.info('[publishing-check]', JSON.stringify({ youtube: Object.values(visibility), instagram: issue || 'ok' }));
      return json({ checked: true });
    }
    if (action === 'ready' || action === 'claim') {
      const platforms = await activeAccounts();
      if (!platforms.length) return json({ ready: false });
      if (action === 'ready') {
        const { data, error } = await db.from('social_videos').select('id').in('state',['queued','working']).lte('available_at',new Date().toISOString()).limit(1);
        if (error) throw error;
        if(data.length && platforms.includes('youtube')){
          const a=await account('youtube');
          if(!('refresh_token' in a))return json({},502);
          try{
            await googleToken({client_id:a.client_id,client_secret:a.client_secret,refresh_token:a.refresh_token,grant_type:'refresh_token'});
          }catch{
            console.warn('[publishing-check] YouTube authorization unavailable before rendering');
            return json({ready:false},503);
          }
        }
        return json({ ready: !!data.length });
      }
      for (let i = 0; i < 3; i++) {
        const { data, error } = await db.rpc('claim_social_video');
        if (error) throw error;
        const claimed = data?.[0];
        if (claimed?.youtube_id && !claimed.instagram_id && platforms.includes('instagram')) {
          const a = await account('instagram');
          const issue = 'pageToken' in a ? await instagramIssue(a) : '';
          if (issue.startsWith('Instagram token') || issue.startsWith('Instagram permission')) {
            const { error: stopError } = await db.from('social_videos')
              .update({state:'review', lease:null, last_error:issue})
              .eq('id',claimed.id).eq('lease',claimed.lease).is('pending',null);
            if (stopError) throw stopError;
            continue;
          }
        }
        if (claimed && (!claimed.payload?.lesson || typeof claimed.payload.kids !== 'boolean')) {
          await db.from('social_videos').update({state:'review',lease:null,last_error:'Awaiting approval'}).eq('id',claimed.id).eq('lease',claimed.lease);
          continue;
        }
        return json({ job: claimed, platforms, storage: process.env.NEXT_PUBLIC_SUPABASE_URL });
      }
      return json({job:null});
    }
    if (!id || !lease) return json({}, 400);
    const current = () => db.from('social_videos');
    const { data: job } = await current().select('payload,pending,attempts,youtube_id,instagram_id,last_error').eq('id',id).eq('lease',lease).eq('state','working').single();
    if (!job) return json({}, 409);
    const object = id + '-' + lease + '.mp4';
    const patch = async (fields: Record<string, unknown>) => {
      let q = current().update(fields).eq('id',id).eq('lease',lease);
      q = job.pending ? q.eq('pending',job.pending) : q.is('pending',null);
      const { error } = await q.select('id').single();
      if (error) throw error;
    };
    if (action === 'failed') {
      await patch({ state: job.pending || job.attempts >= 3 ? 'review' : 'queued', lease: null,
        last_error: job.pending ? 'Check ' + job.pending + ' for an unconfirmed upload' : reason === 'Instagram account or token failed' && job.last_error?.startsWith('Instagram reel failed (Meta ') ? job.last_error : String(reason).slice(0,100),
        available_at: new Date(Date.now()+600000*job.attempts).toISOString() });
    } else if (action === 'uploaded' && job.pending === 'youtube' && typeof result === 'string' && /^[\w-]{6,32}$/.test(result)) {
      await patch({ youtube_id: result, pending: null });
    } else if (job.pending) return json({},409);
    else if (action === 'done') {
      await patch({ state: 'done', lease: null, last_error: null });
    } else if (action === 'youtube' && !job.youtube_id) {
      const a = await account('youtube');
      if (!('refresh_token' in a)) throw Error();
      const token = await googleToken({ client_id: a.client_id, client_secret: a.client_secret, refresh_token: a.refresh_token, grant_type: 'refresh_token' });
      const init = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
        method:'POST', headers: { Authorization:'Bearer '+token.access_token,'Content-Type':'application/json','X-Upload-Content-Type':'video/mp4','X-Upload-Content-Length':String(bytes) },
        body: JSON.stringify({ snippet: { title: meta.title, description: (job.payload.href ? meta.description : 'Mashq · https://www.moviydaftar.uz/mashq/'+id+'\n\n'+meta.description).replace(/[<>]/g,'').slice(0,4400), tags:meta.tags, categoryId:'27', defaultLanguage:meta.lang || 'uz' },
          status: { privacyStatus:'public', selfDeclaredMadeForKids:job.payload.kids } })
      });
      const url = init.headers.get('location');
      if (!init.ok || !url) throw Error();
      await patch({ pending:'youtube' });
      return json({ url });
    } else if (action === 'stage' && !job.instagram_id) {
      const { data, error } = await bucket.createSignedUploadUrl(object);
      if (error) throw error;
      return json({ url: data.signedUrl });
    } else if (action === 'cleanup') {
      await bucket.remove([object]);
    } else if (['reel','status','publish'].includes(action) && !job.instagram_id) {
      const a = await account('instagram');
      if (!('pageToken' in a)) throw Error();
      const call = async (path: string, params?: Record<string,string>) => {
        const res = await fetch(graph+'/'+path, { headers:{ Authorization:'Bearer '+a.pageToken }, cache:'no-store',
          ...(params && { method:'POST',body:new URLSearchParams(params) }) });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const code = Number(body.error?.code || res.status);
          const sub = Number(body.error?.error_subcode || 0);
          const detail = code === 190 ? 'Reconnect Instagram' : code === 10 || code === 200 ? 'Check publishing permission' : 'Check Reel settings';
          const diagnostic = 'Instagram ' + action + ' failed (Meta ' + code + (sub ? '/' + sub : '') + '). ' + detail;
          if (action === 'reel') {
            await patch({ last_error: diagnostic });
          }
          console.error('[social-video]', diagnostic);
          throw Error();
        }
        return res.json();
      };
      if (action === 'reel') {
        const { data, error } = await bucket.createSignedUrl(object,3600);
        if (error) throw error;
        const reel = await call(a.igId+'/media',{ media_type:'REELS',video_url:data.signedUrl,caption:(meta.title+'\n\n'+meta.description).slice(0,2200),share_to_feed:'true' });
        return json({ container:reel.id });
      }
      if (!/^\d+$/.test(container)) throw Error();
      if (action === 'status') return json({ status:(await call(container+'?fields=status_code')).status_code });
      await patch({ pending:'instagram' });
      job.pending = 'instagram';
      const post = await call(a.igId+'/media_publish',{creation_id:container});
      if (!post.id) throw Error();
      await patch({ pending:null, instagram_id:post.id });
    } else return json({},400);
    return json({ ok:true });
  } catch { return json({},502); }
}
