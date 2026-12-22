import { createPublicKey, verify } from 'node:crypto';

const issuer = 'https://token.actions.githubusercontent.com';
const repo = 'BakhtiyorRustamov/quvnoqtest.uz';
const audience = 'https://www.moviydaftar.uz/api/social/worker';

export async function isVideoWorker(req: Request) {
  const token = req.headers.get('authorization') || '';
  if (!token.startsWith('Bearer ') || token.length > 16000) return false;
  try {
    const parts = token.slice(7).split('.');
    if (parts.length !== 3) return false;
    const [header, body, signature] = parts;
    const decode = (s: string) => JSON.parse(Buffer.from(s, 'base64url').toString());
    const { alg, kid } = decode(header);
    if (alg !== 'RS256' || typeof kid !== 'string') return false;
    const keys = await fetch(issuer + '/.well-known/jwks', { next: { revalidate: 600 } }).then(r => r.json());
    const key = keys.keys.find((k: { kid: string; kty: string }) => k.kid === kid && k.kty === 'RSA');
    if (!key || !verify('RSA-SHA256', Buffer.from(header + '.' + body), createPublicKey({ key, format: 'jwk' }), Buffer.from(signature, 'base64url'))) return false;
    const c = decode(body);
    const now = Date.now()/1000;
    return c.iss === issuer && c.aud === audience && c.exp > now && c.nbf <= now + 30 &&
      c.repository_id === '1270981064' && c.repository === repo && c.ref === 'refs/heads/main' &&
      c.workflow_ref === repo + '/.github/workflows/social-videos.yml@refs/heads/main' &&
      (!c.job_workflow_ref || c.job_workflow_ref === c.workflow_ref) &&
      ['schedule','workflow_dispatch','push'].includes(c.event_name);
  } catch { return false; }
}
