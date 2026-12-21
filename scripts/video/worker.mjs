import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { record, freshAnswer } from './make-video.mjs';
import { youtube, instagram } from './platforms.mjs';

const env = process.env;
const base = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
const yt = env.YT_PRIVACY;
const ig = env.IG_PUBLISH === 'on';
if (!base || !key || (!yt && !ig)) throw new Error('Set Supabase and at least one publishing destination');
if (yt && (!['public', 'unlisted', 'private'].includes(yt) || !['yes', 'no'].includes(env.YT_KIDS) ||
    !env.YT_CLIENT_ID || !env.YT_CLIENT_SECRET || !env.YT_REFRESH_TOKEN)) throw new Error('Check YouTube settings');
if (ig && (!env.IG_ACCESS_TOKEN || !env.IG_USER_ID)) throw new Error('Check Instagram settings');
if (env.VIDEO_BASE_URL !== 'https://www.moviydaftar.uz') throw new Error('Use the production recorder');

async function db(route, method, data, type = 'application/json') {
  const r = await fetch(base + route, {
    method, headers: { apikey: key, Authorization: 'Bearer ' + key, 'content-type': type, Prefer: 'return=representation', 'x-upsert': 'true' },
    body: Buffer.isBuffer(data) ? data : JSON.stringify(data)
  });
  if (!r.ok) throw new Error('Video storage or queue error ' + r.status);
  return r.json();
}

async function processJob(job) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'moviy-'));
  const object = 'social-renders/' + job.id + '.mp4';
  let pending = null;
  async function save(patch) {
    const rows = await db('/rest/v1/social_videos?id=eq.' + job.id + '&lease=eq.' + job.lease, 'PATCH', patch);
    if (rows.length !== 1) throw new Error('Lost job lease');
  }
  async function start(name) {
    await save({ pending: name });
    pending = name;
  }
  async function finish(name, id) {
    await save({ [name + '_id']: id, pending: null });
    pending = null;
  }
  try {
    const item = job.payload;
    if (!item.lesson) {
      const answer = await freshAnswer(item.question, item.lang);
      item.lesson = answer.lesson;
      await save({ payload: item });
    }
    const file = await record(item, dir);
    const body = fs.readFileSync(file);
    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
    const errors = [];
    if (yt && !job.youtube_id) {
      try {
        await finish('youtube', await youtube(body, meta, yt, env.YT_KIDS === 'yes', () => start('youtube')));
      } catch (e) {
        if (pending) throw e;
        errors.push('YouTube');
      }
    }
    if (ig && !job.instagram_id) {
      try {
        await db('/storage/v1/object/' + object, 'POST', body, 'video/mp4');
        const { signedURL } = await db('/storage/v1/object/sign/' + object, 'POST', { expiresIn: 3600 });
        if (!signedURL?.startsWith('/object/sign/')) throw new Error('Missing signed URL');
        await finish('instagram', await instagram(base + '/storage/v1' + signedURL, meta, () => start('instagram')));
      } catch (e) {
        if (pending) throw e;
        errors.push('Instagram');
      } finally {
        await db('/storage/v1/object/social-renders', 'DELETE', { prefixes: [job.id + '.mp4'] }).catch(() => console.warn('Private render cleanup failed'));
      }
    }
    if (errors.length) throw new Error(errors.join(' + ') + ' preparation failed');
    await save({ state: 'done', lease: null, last_error: null });
    console.log('Completed job', job.id);
  } catch (e) {
    const state = pending || job.attempts >= 3 ? 'review' : 'queued';
    const reason = pending ? 'Check ' + pending + ' for an unconfirmed upload' :
      /^(YouTube|Instagram|Missing lesson|voice failed|Invalid lesson|Incomplete recording)/.test(e.message) ? e.message.slice(0, 120) : 'Generation or storage failed';
    await save({ state, lease: null, last_error: reason, available_at: new Date(Date.now() + 600000 * job.attempts).toISOString() });
    console.error(job.id, state, reason);
    process.exitCode = 1;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

for (let i = 0; i < 3; i++) {
  const [job] = await db('/rest/v1/rpc/claim_social_video', 'POST', {});
  if (!job) break;
  await processJob(job);
}
