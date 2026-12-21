import test from 'node:test';
import assert from 'node:assert/strict';
import { youtube, instagram } from './platforms.mjs';

const config = { YT_CLIENT_ID: 'id', YT_CLIENT_SECRET: 'secret', YT_REFRESH_TOKEN: 'token', IG_USER_ID: '123', IG_ACCESS_TOKEN: 'token' };
const meta = { title: 'Dars', description: 'Dars', lang: 'uz' };
test('YouTube sets privacy and marks the transfer before sending the MP4', async t => {
  let marked = false;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.includes('oauth2')) return Response.json({ access_token: 'test' });
    if (url.includes('resumable')) {
      assert.deepEqual(JSON.parse(options.body).status, { privacyStatus: 'private', selfDeclaredMadeForKids: true });
      return new Response('', { headers: { location: 'https://example.com/upload' } });
    }
    assert.equal(marked, true);
    assert.equal(options.method, 'PUT');
    return Response.json({ id: 'yt' });
  });
  assert.equal(await youtube(Buffer.from('video'), meta, 'private', true, () => { marked = true; }, config), 'yt');
});

for (const status of ['ERROR', 'FINISHED']) {
  test('Reels processing ' + status, async t => {
    let marked = false;
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      if (url.endsWith('/media')) {
        assert.equal(options.body.get('media_type'), 'REELS');
        return Response.json({ id: 'container' });
      }
      if (url.includes('status_code')) return Response.json({ status_code: status });
      assert.equal(marked, true);
      assert.equal(options.body.get('creation_id'), 'container');
      return Response.json({ id: 'ig' });
    });
    const result = instagram('https://example.com/video', meta, () => { marked = true; }, config);
    if (status === 'ERROR') {
      await assert.rejects(result, /processing failed/);
      assert.equal(marked, false);
    } else assert.equal(await result, 'ig');
  });
}
