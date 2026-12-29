import { redirect } from 'next/navigation';
import { getStore } from '@/lib/store';
import AiChat from '@/components/ai/AiChat';

export const dynamic = 'force-dynamic';

/**
 * AI tutor. Open to every plan: Mufassal (detailed board) requests are limited per
 * plan on the server (src/lib/plans.ts), so the page itself is not gated.
 */
export default async function AiPage() {
  const user = await getStore().getCurrent();
  if (!user) redirect('/dashboard');
  return <AiChat key={user.publicId} accountId={user.publicId} />;
}
