import { isAdmin } from '@/lib/admin';
import { sbAdmin } from '@/lib/supabaseAdmin';
import Connections from './Connections';

export const dynamic = 'force-dynamic';

export default async function Videos() {
  // OAuth returns from a different site. The existing Strict admin cookie is
  // checked on the same-origin POST, never weakened for a third-party redirect.
  if (!(await isAdmin())) return <Connections accounts={[]} signedIn={false} />;
  const { data, error } = await sbAdmin().from('social_connections').select('platform,label').eq('enabled', true);
  if (error) throw Error('Publishing settings unavailable');
  const { data: jobs } = await sbAdmin().from('social_videos').select('state,created_at,youtube_id,instagram_id,last_error').order('created_at', { ascending: false }).limit(8);
  return <Connections accounts={data} signedIn jobs={jobs || []} />;
}
