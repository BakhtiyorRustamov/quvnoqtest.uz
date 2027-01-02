import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { sbAdmin } from '@/lib/supabaseAdmin';

export const origin = 'https://www.moviydaftar.uz';
export const redirectUri = origin + '/admin/videos';
export const graph = 'https://graph.facebook.com/v25.0';
export type Platform = 'youtube' | 'instagram';
export type GoogleClient = { client_id: string; client_secret: string; kids: boolean };
export type Account = (GoogleClient & { refresh_token: string }) | { pageToken: string; igId: string };

function key() {
  const value = process.env.SOCIAL_ENCRYPTION_KEY;
  if (!value || !/^[a-f0-9]{64}$/.test(value)) throw Error('Missing publishing key');
  return Buffer.from(value, 'hex');
}
export function seal(context: string, data: object) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  cipher.setAAD(Buffer.from(context));
  const payload = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), payload]).toString('base64url');
}
export function open(context: string, encoded: string) {
  const raw = Buffer.from(encoded, 'base64url');
  const d = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12));
  d.setAAD(Buffer.from(context));
  d.setAuthTag(raw.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString());
}
export async function saveAccount(platform: Platform, label: string, data: Account) {
  const { error } = await sbAdmin().from('social_connections').upsert({
    platform, label, ciphertext: seal(platform, data), enabled: true, updated_at: new Date().toISOString()
  });
  if (error) throw Error('Connection save failed');
}
export async function activeAccounts() {
  const { data, error } = await sbAdmin().from('social_connections').select('platform').eq('enabled', true);
  if (error) throw Error('Connections unavailable');
  return data.map(row => row.platform as Platform);
}
export async function account(platform: Platform): Promise<Account> {
  const { data } = await sbAdmin().from('social_connections').select('ciphertext').eq('platform', platform).eq('enabled', true).single();
  if (!data) throw Error('Disconnected');
  return open(platform, data.ciphertext);
}
export async function googleToken(params: Record<string, string>) {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams(params), cache: 'no-store' });
  if (!r.ok) throw Error((await r.json().catch(()=>({}))).error === 'invalid_grant' ? 'Reconnect YouTube' : 'Google authorization failed');
  return r.json();
}


// A read-only check for the connected account. Only return safe diagnostics.
export async function instagramIssue(a: { pageToken: string; igId: string }) {
  try {
    const res = await fetch(graph + '/' + a.igId + '/content_publishing_limit', {
      headers: { Authorization: 'Bearer ' + a.pageToken }, cache: 'no-store', signal: AbortSignal.timeout(8000)
    });
    const body = await res.json();
    if (res.ok && Array.isArray(body.data)) return '';
    const code = Number(body.error?.code || res.status);
    if (code === 190) return 'Instagram token expired or invalid (190). Reconnect Instagram.';
    if (code === 10 || code === 200) return 'Instagram permission denied (' + code + '). Grant instagram_content_publish and reconnect.';
    return 'Instagram access check failed (Meta ' + code + ').';
  } catch { return 'Instagram access check timed out.'; }
}

// Batch all recent IDs into one read. Never infer public visibility from an upload ID.
export async function youtubeVisibility(ids: string[]): Promise<Record<string, string>> {
  if (!ids.length) return {};
  try {
    const a = await account('youtube');
    if (!('refresh_token' in a)) return {};
    const token = await googleToken({client_id: a.client_id, client_secret: a.client_secret,
      refresh_token: a.refresh_token, grant_type: 'refresh_token'});
    const query = new URLSearchParams({part:'status', id:ids.join(','), fields:'items(id,status(privacyStatus,uploadStatus))'});
    const r = await fetch('https://www.googleapis.com/youtube/v3/videos?' + query, {
      headers:{Authorization:'Bearer '+token.access_token}, cache:'no-store', signal:AbortSignal.timeout(7000)
    });
    if (!r.ok) return {};
    const items = (await r.json()).items;
    const result: Record<string, string> = {};
    for (const item of items) {
      if (!ids.includes(item.id)) continue;
      const privacy = item.status?.privacyStatus;
      const upload = item.status?.uploadStatus;
      if (['rejected','deleted','failed'].includes(upload)) result[item.id] = upload;
      else if (['private','public','unlisted'].includes(privacy)) result[item.id] = privacy + (upload === 'uploaded' ? ' · processing' : '');
    }
    return result;
  } catch (e) { return e instanceof Error && e.message==='Reconnect YouTube' ? Object.fromEntries(ids.map(id=>[id,'Reconnect YouTube'])) : {}; }
}
