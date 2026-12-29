import { NextRequest, NextResponse } from 'next/server';
import { randomBytes, createHash } from 'node:crypto';
import { isAdmin, ADMIN_COOKIE } from '@/lib/admin';
import { sbAdmin } from '@/lib/supabaseAdmin';
import { findInstagramAccount } from '@/lib/instagramConnection';
import { instagramIssue, graph, googleToken, origin, redirectUri, saveAccount, open, seal } from '@/lib/socialAccounts';

const error = (message: string) => NextResponse.json({ error: message }, { status: 400 });
const cookie = 'md_google_pending';

export async function POST(req: NextRequest) {
  if (req.headers.get('origin') !== origin || !(await isAdmin())) return new NextResponse(null, { status: 403 });
  const session = createHash('sha256').update(req.cookies.get(ADMIN_COOKIE)?.value || '').digest('hex');
  try {
    const b = await req.json();
    if (b.action === 'disconnect' && ['youtube','instagram'].includes(b.platform)) {
      const { error: err } = await sbAdmin().from('social_connections').delete().eq('platform', b.platform);
      if (err) throw err;
    } else if (b.action === 'google') {
      const { client_id, client_secret, redirect_uris } = b.web || {};
      if (typeof client_id !== 'string' || !client_id.endsWith('.apps.googleusercontent.com') ||
          typeof client_secret !== 'string' || !client_secret || !redirect_uris?.includes(redirectUri))
        return error('Download the Web application JSON with the exact redirect address shown here.');
      if (typeof b.kids !== 'boolean') return error('Choose the audience first.');
      const state = randomBytes(32).toString('hex');
      const verifier = randomBytes(48).toString('base64url');
      const params = new URLSearchParams({ client_id, redirect_uri: redirectUri, state, response_type: 'code',
        scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly',
        access_type: 'offline', prompt: 'consent select_account', code_challenge_method: 'S256',
        code_challenge: createHash('sha256').update(verifier).digest('base64url') });
      const res = NextResponse.json({ url: 'https://accounts.google.com/o/oauth2/v2/auth?' + params });
      res.cookies.set(cookie, seal('pending', { session, state, verifier, client_id, client_secret, kids: b.kids, expires: Date.now()+900000 }),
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
