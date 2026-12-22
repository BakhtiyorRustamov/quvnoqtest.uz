import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { call } from './identity.mjs';
import { record, freshAnswer } from './make-video.mjs';

async function processJob(job, platforms) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'moviy-'));
  const send = (action, extra) => call(action, { id: job.id, lease: job.lease, ...extra });
  let stage = 'Recording';
  try {
    const item = job.payload;
    if (!item.lesson) item.lesson = (await freshAnswer(item.question, item.lang)).lesson;
    const file = await record(item, dir);
    const body = fs.readFileSync(file);
    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
    const put = async url => {
      const res = await fetch(url, { method:'PUT', headers:{'Content-Type':'video/mp4'}, body });
      if (!res.ok) throw Error('Transfer failed');
      return res;
    };
    let ytFailed = false;
    if (platforms.includes('youtube') && !job.youtube_id) {
      stage = 'YouTube authorization';
      let url;
      try { ({ url } = await send('youtube', { bytes:body.length, meta })); }
      catch { ytFailed = true; }
      if (url) {
        stage = 'YouTube transfer';
        const { id } = await (await put(url)).json();
        await send('uploaded', { result:id });
      }
    }
    if (platforms.includes('instagram') && !job.instagram_id) {
      stage = 'Instagram staging';
      try {
        const { url } = await send('stage');
        await put(url);
        stage = 'Instagram account or token';
        const { container } = await send('reel', { meta });
        stage = 'Instagram processing';
        for (let i = 0; ; i++) {
          const { status } = await send('status', { container });
          if (status === 'FINISHED') break;
          if (status !== 'IN_PROGRESS' || i >= 20) throw Error('Reel unavailable');
          await new Promise(r => setTimeout(r, 30000));
        }
        stage = 'Instagram publishing';
        await send('publish', { container });
      } finally { await send('cleanup').catch(() => console.warn('Check private render cleanup')); }
    }
    if (ytFailed) { stage = 'YouTube authorization'; throw Error(stage); }
    stage = 'Saving upload status';
    await send('done');
    console.log('Completed job', job.id);
  } catch {
    await send('failed', { reason: stage + ' failed' });
    console.error(stage, 'failed', job.id);
    process.exitCode = 1;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

for (let i = 0; i < 3; i++) {
  const { job, platforms, storage } = await call('claim');
  if (!job) break;
  process.env.NEXT_PUBLIC_SUPABASE_URL = storage;
  await processJob(job, platforms);
}
