// No queue access, student content, model calls or platform uploads.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import ffmpeg from 'ffmpeg-static';
import { record } from './make-video.mjs';

const tone = execFileSync(ffmpeg, ['-v','error','-f','lavfi','-i','sine=frequency=440:duration=0.7','-f','mp3','pipe:1']);
const server = createServer((_req, res) => res.end(tone));
const dir = mkdtempSync(join(tmpdir(), 'video-check-'));
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:' + server.address().port;
  const title = 'Qoʻshish';
  const steps = ['2 + 3', '2 + 3 = 5'].map(text => ({
    clear: true, say: text, next: 'Davom etamiz', draw: [
      { t: 'title', text: title }, { t: 'formula', text, x: 35, y: 30 }
    ]
  }));
  const file = await record({ question: title, lesson: { title, steps },
    audio: ['g11/math/1/main-1-test.mp3', 'g11/math/1/main-2-test.mp3'], lang:'uz' }, dir);
  execFileSync(ffmpeg, ['-v','error','-xerror','-i',file,'-map','0:v','-map','0:a','-f','null','-']);
  console.log('Recording and decoding both tracks succeeded');
} finally {
  server.close();
  rmSync(dir, { recursive: true, force: true });
}
