type Instagram = { id?: string; username?: string };
type Page = { name?: string; access_token?: string; instagram_business_account?: Instagram };
type PageList = {
  data?: Page[];
  paging?: { next?: string; cursors?: { after?: string } };
  error?: { code?: number; error_subcode?: number };
};

const isTarget = (username?: string) =>
  username?.trim().replace(/^@/, '').toLowerCase() === 'moviydaftar';

export async function findInstagramAccount(graph: string, token: string, request: typeof fetch = fetch):
  Promise<{ pageToken: string; igId: string } | { error: string }> {
  const pages: Page[] = [];
  let after: string | undefined;
  // Never follow Meta's next URL (it may contain a token); use only its cursor.
  for (let i = 0; i < 10; i++) {
    const params = new URLSearchParams({
      fields: 'name,access_token,instagram_business_account{id,username}', limit: '100'
    });
    if (after) params.set('after', after);
    const res = await request(graph + '/me/accounts?' + params, {
      headers: { Authorization: 'Bearer ' + token },
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000)
    });
    const body: PageList = await res.json();
    if (!res.ok || body.error || !Array.isArray(body.data)) {
      if (body.error?.code === 190)
        return { error: 'Meta rejected the token. In Graph API Explorer select your MoviyDaftar app, generate a fresh User Token and paste it here.' };
      const code = typeof body.error?.code === 'number' ? ' (Meta error ' + body.error.code + ')' : '';
      return { error: 'Meta could not list your Facebook Pages' + code + '. Check that you granted pages_show_list, pages_read_engagement, instagram_basic and instagram_content_publish to the app.' };
    }
    const match = body.data.find(p => isTarget(p.instagram_business_account?.username));
    if (match) {
      if (match.access_token && match.instagram_business_account?.id)
        return { pageToken: match.access_token, igId: match.instagram_business_account.id };
      return { error: 'Meta found @moviydaftar but did not grant a Page access token. Check your Page access in Business Suite and reauthorize the app.' };
    }
    pages.push(...body.data);
    const next = body.paging?.next && body.paging.cursors?.after;
    if (!next || next === after) break;
    after = next;
    if (i === 9) return { error: 'Meta returned too many Pages to check. Generate a new token and authorize only the MoviyDaftar Page.' };
  }
  if (!pages.length)
    return { error: 'Meta returned no Facebook Pages. Grant the app access to the MoviyDaftar Page and generate a new User Token.' };
  const names = pages.slice(0, 5).map(p => {
    const name = (p.name || 'Unnamed Page').slice(0, 70);
    const username = p.instagram_business_account?.username;
    return username ? name + ' (@' + username.slice(0, 30) + ')' : name;
  }).join(', ') + (pages.length > 5 ? ', …' : '');
  return { error: 'Meta returned these Pages: ' + names + '. None has the linked Instagram account @moviydaftar. Check that the MoviyDaftar Page is authorized and that Instagram is connected to that Page.' };
}
