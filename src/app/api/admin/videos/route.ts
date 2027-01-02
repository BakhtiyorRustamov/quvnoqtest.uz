import { NextRequest, NextResponse } from 'next/server';
import { randomBytes, createHash } from 'node:crypto';
import { isAdmin, ADMIN_COOKIE } from '@/lib/admin';
import { sbAdmin } from '@/lib/supabaseAdmin';
import { findInstagramAccount } from '@/lib/instagramConnection';
import { account, instagramIssue, graph, googleToken, origin, redirectUri, saveAccount, open, seal } from '@/lib/socialAccounts';

const error = (message: string) => NextResponse.json({ error: message }, { status: 400 });
import { makeAiBoard } from '@/lib/aiBoard';
import { getBoardLesson } from '@/content/g11/board';
import { lessonAudioPrefix } from '@/content/g11/board/types';
import { readManifest, trackReady } from '@/lib/lab/lessonVoice';
import { queueVoicedLesson } from '@/lib/socialVideo';
export const maxDuration = 120;
const cookie = 'md_google_pending';

export async function POST(req: NextRequest) {
  if (req.headers.get('origin') !== origin || !(await isAdmin())) return new NextResponse(null, { status: 403 });
  const session = createHash('sha256').update(req.cookies.get(ADMIN_COOKIE)?.value || '').digest('hex');
  try {
    const b = await req.json();
    if (b.action === 'lesson') {
      const lesson = getBoardLesson(String(b.slug), Number(b.n));
      if (!lesson?.steps.length || !/^[a-z0-9-]+$/.test(b.slug)) return error('Check subject slug and lesson number.');
      const prefix = lessonAudioPrefix(b.slug,lesson.n);
      const m = await readManifest(prefix);
      if (!m?.main || !trackReady(m,lesson,'main')) return error('Start this lesson on the site and wait for its narration first.');
      if (!await queueVoicedLesson(prefix,lesson,m.main.key,m.main.files)) return error('Check publishing settings.');
      return NextResponse.json({ok:true});
    }
    if (['prepare','approve','reject'].includes(b.action)) {
      const db = sbAdmin();
      const draft = () => db.from('social_videos');
      const {data:j} = await draft().select('payload').eq('id',b.id).eq('last_error','Awaiting approval').eq('state','review').single();
      if (!j || Boolean(j.payload.lesson) !== b.ready) return error('Refresh to see the latest version.');
      let change:Record<string,unknown> = {last_error:'Rejected'};
      if (b.action === 'prepare') {
        if (b.ready) return error('Already prepared');
        const {lesson} = await makeAiBoard({question:j.payload.question,lang:j.payload.lang,grade:11});
        change={payload:{...j.payload,lesson}};
      }
      if (b.action === 'approve') {
        if (!b.ready || typeof b.kids !== 'boolean') return error('Review the script and choose the audience.');
        change={state:'queued',available_at:new Date().toISOString(),last_error:null,attempts:0,payload:{...j.payload,kids:b.kids}};
      }
      const update = draft().update(change).eq('id',b.id).eq('state','review').eq('last_error','Awaiting approval')
        .is('pending',null).is('youtube_id',null).is('instagram_id',null);
      const {error:failed} = await (b.ready ? update.not('payload->lesson','is',null) : update.is('payload->lesson',null)).select('id').single();
      if (failed) return error('Draft changed. Refresh and check again.');
      return NextResponse.json({ok:true});
    }
    if (b.action === 'disconnect' && ['youtube','instagram'].includes(b.platform)) {
      const { error: err } = await sbAdmin().from('social_connections').delete().eq('platform', b.platform);
      if (err) throw err;
    } else if (b.action === 'google' || b.action === 'renewGoogle') {
      if (b.consent !== true) return error('Please accept the privacy policy and terms before authorizing YouTube.');
      if(b.action==='renewGoogle'){
        const saved=await account('youtube');
        if(!('refresh_token' in saved))return error('Connect YouTube first.');
        b.web={client_id:saved.client_id,client_secret:saved.client_secret,redirect_uris:[redirectUri]};
      }
      // Legacy client default is unused. Each approved video carries its own audience.
      const { client_id, client_secret, redirect_uris } = b.web || {};
      if (typeof client_id !== 'string' || !client_id.endsWith('.apps.googleusercontent.com') ||
          typeof client_secret !== 'string' || !client_secret || !redirect_uris?.includes(redirectUri))
        return error('Download the Web application JSON with the exact redirect address shown here.');

      const state = randomBytes(32).toString('hex');
      const verifier = randomBytes(48).toString('base64url');
      const params = new URLSearchParams({ client_id, redirect_uri: redirectUri, state, response_type: 'code',
        scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
        access_type: 'offline', prompt: 'consent select_account', code_challenge_method: 'S256',
        code_challenge: createHash('sha256').update(verifier).digest('base64url') });
      const res = NextResponse.json({ url: 'https://accounts.google.com/o/oauth2/v2/auth?' + params });
      res.cookies.set(cookie, seal('pending', { session, state, verifier, client_id, client_secret, kids: true, expires: Date.now()+900000 }),
        { secure: true, httpOnly: true, sameSite: 'lax', path: '/api/admin/videos', maxAge: 900 });
      return res;
    } else if (b.action === 'callback') {
      const p = open('pending', req.cookies.get(cookie)?.value || '');
      if (p.session !== session || p.state !== b.state || Date.now() > p.expires || !b.code) return error('Sign in again and retry.');
      const client = { client_id: p.client_id, client_secret: p.client_secret };
      const token = await googleToken({ ...client, code: b.code, code_verifier: p.verifier, grant_type: 'authorization_code', redirect_uri: redirectUri });
      if (!token.refresh_token || !token.scope?.includes('youtube.upload')) return error('Allow YouTube uploads and retry.');
      const channel = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
        { headers: { Authorization: 'Bearer ' + token.access_token }, cache: 'no-store' });
      const channels = (await channel.json()).items;
      if (!channel.ok || channels?.length !== 1 || channels[0].snippet.customUrl?.toLowerCase() !== '@moviydaftaruz')
        return error('Select @moviydaftaruz and allow channel access. Check that YouTube Data API v3 is enabled.');
      await saveAccount('youtube', '@moviydaftaruz', { ...client, refresh_token: token.refresh_token, kids: p.kids });
      const res = NextResponse.json({ ok: true });
      res.cookies.set(cookie, '', { path: '/api/admin/videos', maxAge: 0 });
      return res;
    } else if (b.action === 'instagram' && typeof b.token === 'string') {
      const token = b.token.trim();
      if (!token || /\s/.test(token)) return error('Paste the complete Meta User Access Token, not a password.');
      const connection = await findInstagramAccount(graph, token);
      if ('error' in connection) return error(connection.error);
      const issue = await instagramIssue(connection);
      if (issue.startsWith('Instagram token') || issue.startsWith('Instagram permission')) return error(issue);
      await saveAccount('instagram', '@moviydaftar', connection);
      // A confirmed YouTube upload must never be repeated on Instagram reconnection.
      if (!issue) await sbAdmin().from('social_videos').update({ state:'queued', attempts:0, last_error:null, available_at:new Date().toISOString() })
        .eq('state','review').is('pending',null).is('instagram_id',null).not('youtube_id','is',null)
        .or('last_error.like.Instagram token*,last_error.like.Instagram permission*,last_error.like.Instagram account or token*,last_error.like.Instagram reel failed*');
    } else return error('Unknown request.');
    return NextResponse.json({ ok: true });
  } catch {
    return error('Could not connect. Check permissions and try again with a fresh authorization.');
  }
}

