const endpoint = 'https://www.moviydaftar.uz/api/social/worker';

export async function headers() {
  const url = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
  url.searchParams.set('audience', endpoint);
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN } });
  if (!r.ok) throw Error('GitHub identity unavailable');
  const { value } = await r.json();
  if (!value) throw Error('No workflow identity');
  return { Authorization: 'Bearer ' + value, 'Content-Type': 'application/json' };
}

export async function call(action, params = {}) {
  const r = await fetch(endpoint, { method: 'POST', headers: await headers(), redirect:'error', body: JSON.stringify({ ...params, action }) });
  if (!r.ok) throw Error(action + ' failed (' + r.status + ')');
  return r.json();
}
