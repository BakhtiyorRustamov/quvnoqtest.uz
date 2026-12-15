import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';

let status = 200;
let requests = 0;
const server = http.createServer((req, res) => {
  requests++;
  req.resume();
  if (status !== 200) {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'no_user' }));
    return;
  }
  const wav = Buffer.alloc(48);
  wav.write('RIFF');
  wav.writeUInt32LE(2, 24);
  wav.writeUInt32LE(4, 40);
  res.writeHead(200, { 'content-type': 'audio/wav' });
  res.end(wav);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
process.env.VIDEO_BASE_URL = `http://127.0.0.1:${server.address().port}`;
process.env.VIDEO_SECRET = 'test-secret';
const { voice } = await import('./make-video.mjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'video-test-'));
const file = path.join(dir, 'voice.wav');
after(() => {
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('401 explains the server secret mismatch without retrying', async () => {
  status = 401;
  requests = 0;
  await assert.rejects(voice('test', 'uz', file), /VIDEO_SECRET.*Restart the server/);
  assert.equal(requests, 1);
  assert.equal(fs.existsSync(file), false);
});

test('other non-retryable errors include their status', async () => {
  status = 403;
  requests = 0;
  await assert.rejects(voice('test', 'uz', file), /HTTP 403/);
  assert.equal(requests, 1);
});

test('successful voice requests save audio and return its duration', async () => {
  status = 200;
  assert.equal(await voice('test', 'uz', file), 1);
  assert.equal(fs.statSync(file).size, 48);
});
