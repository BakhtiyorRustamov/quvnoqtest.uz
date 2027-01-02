import { isAdmin } from '@/lib/admin';
import { sbAdmin } from '@/lib/supabaseAdmin';
import { youtubeVisibility, instagramIssue, account } from '@/lib/socialAccounts';
import Connections from './Connections';

export const dynamic = 'force-dynamic';

export default async function Videos() {
  // OAuth returns from a different site. The existing Strict admin cookie is
  // checked on the same-origin POST, never weakened for a third-party redirect.
  if (!(await isAdmin())) return <Connections accounts={[]} signedIn={false} />;
  const { data, error } = await sbAdmin().from('social_connections').select('platform,label').eq('enabled', true);
  if (error) throw Error('Publishing settings unavailable');
  const { data: jobs } = await sbAdmin().from('social_videos').select('id,payload,state,created_at,youtube_id,instagram_id,last_error').order('created_at', { ascending: false }).limit(100);
  const ids = (jobs || []).flatMap(j => j.youtube_id ? [String(j.youtube_id)] : []);
  const [visibility, issue] = await Promise.all([
    youtubeVisibility(ids.slice(0,50)),
    data.some(row => row.platform === 'instagram')
      ? account('instagram').then(a => 'pageToken' in a ? instagramIssue(a) : '').catch(() => 'Could not check Instagram.')
      : Promise.resolve('')
  ]);
  return <Connections accounts={data} signedIn jobs={(jobs || []).map(({payload,...row})=>({...row,question:payload.question,steps:payload.lesson?.steps?.map((s:{say:string})=>({say:s.say}))}))} visibility={visibility} instagramWarning={issue} />;
}
