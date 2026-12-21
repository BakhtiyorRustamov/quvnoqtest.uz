// Mark the irreversible request before sending bytes. An ambiguous response needs reconciliation.
export async function youtube(body, meta, privacy, kids, beforeSend, env = process.env) {
  const { YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN } = env;
  if (!YT_CLIENT_ID || !YT_CLIENT_SECRET || !YT_REFRESH_TOKEN) throw new Error('Missing YouTube credentials');
  const tok = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: YT_CLIENT_ID, client_secret: YT_CLIENT_SECRET, refresh_token: YT_REFRESH_TOKEN, grant_type: 'refresh_token' })
  }).then(r => r.json());
  if (!tok.access_token) throw new Error('YouTube token exchange failed');
  const description = meta.description.replace(/[<>]/g, '').slice(0, 4500);
  const init = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tok.access_token, 'content-type': 'application/json', 'X-Upload-Content-Type': 'video/mp4', 'X-Upload-Content-Length': String(body.length) },
    body: JSON.stringify({
      snippet: { title: meta.title, description, tags: meta.tags, categoryId: '27', defaultLanguage: meta.lang || 'uz', defaultAudioLanguage: meta.lang || 'uz' },
      status: { privacyStatus: privacy, selfDeclaredMadeForKids: kids }
    })
  });
  const url = init.headers.get('location');
  if (!init.ok || !url) throw new Error('YouTube upload initialization failed ' + init.status);
  await beforeSend();
  const up = await fetch(url, { method: 'PUT', headers: { 'content-type': 'video/mp4' }, body });
  const result = await up.json();
  if (!up.ok || !result.id) throw new Error('YouTube upload unconfirmed ' + up.status);
  return result.id;
}

export async function instagram(url, meta, beforeSend, env = process.env) {
  const { IG_USER_ID, IG_ACCESS_TOKEN, IG_GRAPH_VERSION = 'v25.0' } = env;
  if (!/^\d+$/.test(IG_USER_ID) || !IG_ACCESS_TOKEN || !/^v\d+\.0$/.test(IG_GRAPH_VERSION)) throw new Error('Invalid Instagram settings');
  const graph = 'https://graph.facebook.com/' + IG_GRAPH_VERSION + '/';
  const request = async (endpoint, params) => {
    const r = await fetch(graph + endpoint, {
      headers: { Authorization: 'Bearer ' + IG_ACCESS_TOKEN },
      ...(params && { method: 'POST', body: new URLSearchParams(params) })
    });
    const data = await r.json();
    if (!r.ok || data.error) throw new Error('Instagram API error ' + (data.error?.code || r.status));
    return data;
  };
  const caption = (meta.title + '\n\n' + meta.description).slice(0, 2200);
  const container = await request(IG_USER_ID + '/media', { media_type: 'REELS', video_url: url, caption, share_to_feed: 'true' });
  if (!container.id) throw new Error('Instagram container missing');
  for (let i = 0; i < 20; i++) {
    const { status_code } = await request(container.id + '?fields=status_code');
    if (status_code === 'FINISHED') {
      await beforeSend();
      const published = await request(IG_USER_ID + '/media_publish', { creation_id: container.id });
      if (!published.id) throw new Error('Instagram publication unconfirmed');
      return published.id;
    }
    if (status_code !== 'IN_PROGRESS') throw new Error('Instagram processing failed');
    await new Promise(resolve => setTimeout(resolve, 30000));
  }
  throw new Error('Instagram processing timed out');
}
