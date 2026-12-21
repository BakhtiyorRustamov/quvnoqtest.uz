#!/usr/bin/env node
/**
 * Publish a recorded video (after you have watched it):
 *   npm run video:publish -- videos/<folder> --youtube              (uploads as PRIVATE by default)
 *   npm run video:publish -- videos/<folder> --youtube --public
 *   npm run video:publish -- videos/<folder> --instagram            (Reels)
 *
 * YouTube: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN in .env (run `npm run video:auth` once).
 * Instagram: IG_USER_ID and IG_ACCESS_TOKEN (Instagram professional account linked to a Facebook Page,
 * permission instagram_content_publish). The MP4 is put in the public Supabase "videos" bucket so Instagram can fetch it.
 */
import fs from 'node:fs';
import { youtube, instagram } from './platforms.mjs';
import path from 'node:path';
import { ROOT, sbUpdate, sbUploadPublic, arg } from './env.mjs';

const folder = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!folder) {
  console.log('Usage: npm run video:publish -- videos/<folder> [--youtube] [--public] [--instagram]');
  process.exit(0);
}
const dir = path.resolve(ROOT, folder);
const file = path.join(dir, 'video.mp4');
const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
if (!fs.existsSync(file)) throw new Error(`no video.mp4 in ${dir}`);

const body = fs.readFileSync(file);
const manual = async () => {};
if (arg('youtube')) {
  const privacy = arg('public') ? 'public' : arg('unlisted') ? 'unlisted' : 'private';
  const youtube_id = await youtube(body, meta, privacy, !!arg('kids'), manual);
  if (meta.queueId) await sbUpdate('board_videos', meta.queueId, { youtube_id, status: 'published' });
  console.log('YouTube: https://youtu.be/' + youtube_id);
}
if (arg('instagram')) {
  const url = await sbUploadPublic(path.basename(dir) + '.mp4', body, 'video/mp4');
  const instagram_id = await instagram(url, meta, manual);
  if (meta.queueId) await sbUpdate('board_videos', meta.queueId, { instagram_id, status: 'published' });
  console.log('Instagram Reel ' + instagram_id);
}
if (!arg('youtube') && !arg('instagram')) console.log('Add --youtube and/or --instagram.');
