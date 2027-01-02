'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

type Props = {
  visibility?: Record<string, string>;
  instagramWarning?: string;
  signedIn: boolean;
  accounts: { platform: string; label: string }[];
  jobs?: { id:string; question:string; steps?: {say:string}[]; state: string; created_at: string; youtube_id: string | null; instagram_id: string | null; last_error: string | null }[];
};
const project = '?project=gen-lang-client-0677504679';
const address = 'https://www.moviydaftar.uz/admin/videos';
const button = 'rounded-xl bg-blue-800 px-4 py-3 text-white font-bold disabled:opacity-50';
const link = 'font-bold text-blue-800 underline';
const card = 'my-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4';

export default function Connections({ signedIn, accounts, jobs = [], visibility = {}, instagramWarning }: Props) {
  const router = useRouter();
  const [google,setGoogle]=useState(false);
  const [consent,setConsent]=useState(false);
  const [renew, setRenew] = useState(false);
  const pending = jobs.some(j => j.state === 'working' || j.state === 'queued');
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => { if (!document.hidden) router.refresh(); }, 30000);
    return () => clearInterval(timer);
  }, [pending, router]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [audiences, setAudiences] = useState<Record<string, 'yes' | 'no'>>({});
  const once = useRef(false);
  async function send(body: object) {
    setBusy(true);
    setMessage('');
    try {
      const r = await fetch('/api/admin/videos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (r.status === 403) { location.href = '/admin/login'; return; }
      const result = await r.json();
      if (!r.ok) throw Error(result.error || 'Try again.');
      location.replace(result.url || address);
    } catch (e) {
      setBusy(false);
      setMessage((e as Error).message);
    }
  }
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    const params = new URLSearchParams(location.search);
    if (params.has('code') || params.has('error')) {
      history.replaceState(null, '', location.pathname);
      if (params.has('code')) void send({ action: 'callback', code: params.get('code'), state: params.get('state') });
      else setMessage('Google sign-in cancelled. Try again when ready.');
    }
  }, []);
  function connected(platform: string) {
    const account = accounts.find(a => a.platform === platform);
    return account && <div className="flex flex-wrap items-center justify-between gap-3">
      <strong className="text-green-800">Connected · {account.label}</strong>
      <button className={link} disabled={busy} onClick={() => send({ action: 'disconnect', platform })}>Disconnect</button>
    </div>;
  }
  return <main className="mx-auto max-w-2xl px-4 py-10 text-slate-800">
    <a href="/admin" className={link}>← Admin</a>
    <h1 className="mt-5 text-3xl font-black">MoviyDaftar videos</h1>
    <p role="status" className="mt-3 font-bold text-orange-800">{busy ? 'Connecting…' : message}</p>
    {!signedIn ? !busy && <a className={link} href="/admin/login">Sign in to admin, then choose Videos</a> : <>
      <p>New lessons and rewritten questions wait for your approval before public posting. Disconnect to stop future uploads. A job already in progress may finish.</p>
      <section className={card}><h2 className="text-xl font-bold">YouTube · @moviydaftaruz</h2>
      <p className="text-sm">Google authorization uses YouTube upload and read-only access to confirm your channel, upload approved videos, and check upload visibility. Encrypted refresh tokens are stored on the server. You can disconnect or revoke access in <a href="https://security.google.com/settings/security/permissions" className={link}>Google Account permissions</a>.</p>
      <label className="block rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} className="mr-2" /> I agree to the <a className={link} href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>, <a className={link} href="/terms" target="_blank" rel="noreferrer">Terms of Service</a> and <a className={link} href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">YouTube Terms of Service</a>.</label>
      <details className="rounded-xl bg-blue-50 p-3 text-sm"><summary className="cursor-pointer font-bold">Google branding verification</summary><ol className="mt-2 list-decimal space-y-2 pl-5"><li>Verify moviydaftar.uz in <a className={link} href="https://search.google.com/search-console" target="_blank" rel="noreferrer">Search Console</a> using a Google Cloud project owner or editor account.</li><li>In <a className={link} href={'https://console.cloud.google.com/auth/branding'+project} target="_blank" rel="noreferrer">Branding</a>, enter https://www.moviydaftar.uz/ as homepage, https://www.moviydaftar.uz/privacy as privacy policy, and https://www.moviydaftar.uz/terms as terms. Authorized domain is moviydaftar.uz.</li><li>Wait for Google to recognize domain ownership, then resubmit branding and complete any additional verification Google requests.</li></ol></details>
      {Object.values(visibility).includes('Reconnect YouTube') && <p role="alert" className="font-bold text-red-700">Google authorization expired or was revoked. Reconnect YouTube before uploading.</p>}
      {accounts.some(a=>a.platform==='youtube') && <button className={link} disabled={busy || !consent} onClick={()=>send({action:'renewGoogle',consent})}>Reconnect YouTube</button>}
      {accounts.some(a=>a.platform==='youtube') && <button className={link} onClick={()=>setGoogle(!google)}>Change OAuth client</button>}
      {!google && connected('youtube') || <>
        <ol className="list-decimal space-y-3 pl-5">
          <li>Enable <a className={link} target="_blank" rel="noreferrer" href={'https://console.cloud.google.com/apis/library/youtube.googleapis.com'+project}>YouTube Data API v3</a>.</li>
          <li>In <a className={link} target="_blank" rel="noreferrer" href={'https://console.cloud.google.com/auth/audience'+project}>Audience</a>, add the Google account managing this channel as a test user if the app is in Testing.</li>
          <li>Open <a className={link} target="_blank" rel="noreferrer" href={'https://console.cloud.google.com/auth/clients'+project}>Clients</a> → Create client → Web application. Name it MoviyDaftar. Under Authorized redirect URIs add this exact address.</li>
        </ol>
        <button className="w-full break-all rounded-xl bg-blue-50 p-3 text-left text-blue-900" onClick={async e => {
          const el = e.currentTarget;
          await navigator.clipboard.writeText(address);
          el.innerText = address + ' ✓ Copied';
        }}>{address}</button>
        <p>Click Create, download the JSON file and select it here. Allow both permissions when signing in.</p>
        <form className="space-y-4" onSubmit={async e => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          try {
            const file = form.get('json') as File;
            const { web } = JSON.parse(await file.text());
            await send({ action: 'google', web, consent });
          } catch { setMessage('Select the original JSON file downloaded from Google.'); }
        }}>
          <input type="file" className="block w-full" name="json" accept=".json" required />
          <button disabled={busy || !consent} className={button}>Connect YouTube</button>
        </form>
      </>}
      </section>
      <section className={card}><h2 className="text-xl font-bold">Instagram · @moviydaftar</h2>
      <details open={!!instagramWarning}><summary className="cursor-pointer font-bold">{connected('instagram') ? "Account settings" : "Paused · set up Instagram"}</summary>
      {connected('instagram')}
      {instagramWarning && <p className="font-bold text-orange-800">{instagramWarning}</p>}
      {connected('instagram') && <button className={link} type="button" onClick={() => setRenew(!renew)}>{renew ? 'Cancel' : 'Reconnect Instagram'}</button>}
      {(!connected('instagram') || renew) && <>
        <ol className="list-decimal space-y-3 pl-5">
          {!renew && <><li>In Instagram, open <strong>Edit profile → Facebook → Connect</strong> and select the Moviydaftar Facebook Page. Skip this if already linked.</li>
          <li>In <a className={link} href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer">Meta for Developers</a>, choose <strong>Create app</strong>. Enter MoviyDaftar and your contact email.</li>
          <li>On <strong>Use cases</strong>, tap <strong>Content management</strong> or <strong>All</strong>. Select <strong>Manage messaging &amp; content on Instagram</strong> and tap <strong>Next</strong>. On a phone, rotate sideways or swipe left across the list to see the checkbox.</li>
          <li>On <strong>Business</strong>, select the portfolio that manages your Page if you have one. Complete the remaining screens and open the app dashboard.</li>
          <li>Open <strong>Use cases → Customize → API setup with Facebook Login</strong>. Meta may default to Unified login; this connection uses the Facebook Page flow. Sign in as your personal Facebook account that manages the Page.</li></>}
          <li>Open <a className={link} href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noreferrer">Graph API Explorer</a>, select MoviyDaftar and choose <strong>Get User Access Token</strong>. Add the four permissions below.</li>
        </ol>
        <code className="block break-words rounded-xl bg-slate-100 p-3 text-sm">pages_show_list, pages_read_engagement, instagram_basic, instagram_content_publish</code>
        <p>Click <strong>Generate Access Token</strong>. If Meta asks to continue with previous settings, click <strong>Edit settings</strong> rather than Continue. Select the MoviyDaftar Page and linked Instagram account, not an old Page. Paste the new User Token below.</p>
        <details className="rounded-xl bg-blue-50 p-4 text-sm">
          <summary className="cursor-pointer font-bold text-blue-900">Cannot find MoviyDaftar? Check Page access</summary>
          <ol className="mt-3 list-decimal space-y-3 pl-5">
            <li>Open <a className={link} href="https://business.facebook.com/settings/" target="_blank" rel="noreferrer">Meta Business Settings</a>. Select the business portfolio that owns MoviyDaftar (it may still be named QuvnoqTest.Uz).</li>
            <li>Under Accounts → Pages, check the MoviyDaftar Page is present. Under Accounts → Instagram accounts, check @moviydaftar is present and linked to that Page. Make sure your personal Facebook account has access to both and can manage content.</li>
            <li>In Graph API Explorer, reauthorize the app and select MoviyDaftar in the Page access dialog. If Meta remembers only an old Page, review the app's access in <a className={link} href="https://www.facebook.com/settings?tab=business_tools" target="_blank" rel="noreferrer">Business integrations</a> and update its Page and Instagram access.</li>
            <li>The site now checks the MoviyDaftar Page directly. To diagnose access, paste the following request into Graph API Explorer and press Submit. It should return the Page and its linked Instagram username, without exposing your token.</li>
          </ol>
          <code className="mt-3 block break-all rounded-lg bg-white p-3">1566269799900061?fields=id,name,instagram_business_account{'{id,username}'}</code>
        </details>
        <form className="space-y-3" onSubmit={e => {
          e.preventDefault();
          const token = new FormData(e.currentTarget).get('token');
          e.currentTarget.reset();
          void send({ action: 'instagram', token });
        }}>
          <input className="w-full rounded-xl border p-3" name="token" type="password" placeholder="Meta user access token" autoComplete="off" required />
          <button className={button} disabled={busy}>Connect Instagram</button>
        </form>
      </>}
      </details></section>
      <section className={card}><h2 className="text-xl font-bold">Recent videos</h2>
        <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void send({action:'lesson',slug:f.get('slug'),n:f.get('n')})}}>
          <input aria-label="Subject slug" name="slug" defaultValue="matematika" required className="w-36 rounded border p-2"/>
          <input aria-label="Lesson URL number" name="n" type="number" min="1" required placeholder="No." className="w-20 rounded border p-2"/>
          <button disabled={busy} className={link}>Add voiced lesson for review</button>
        </form>
        <p className="text-sm">Use the subject and number from the lesson URL. Existing videos are never duplicated.</p>
        {!jobs.length && <p>No videos queued yet.</p>}
        <p className="text-sm">Automatic uploads run in batches of up to three. Scheduled every 15 minutes, but GitHub may delay runs for hours. Rendering and upload take additional time.</p>
        <a href="https://github.com/BakhtiyorRustamov/quvnoqtest.uz/actions/workflows/social-videos.yml" target="_blank" rel="noreferrer" className={link}>View runs or start a batch on GitHub</a>
        {jobs.map(j => <div key={j.id} className="space-y-1 border-t pt-3 text-sm">
          <h3 className="text-base font-bold">{j.question}</h3>
          {j.last_error==='Awaiting approval' && <div className="rounded-xl bg-sky-50 p-3">
            {j.steps ? <form onSubmit={e=>{e.preventDefault();const audience=audiences[j.id];if (!audience || busy) return;void send({action:'approve',id:j.id,ready:true,kids:audience==='yes'})}}>
              <ol className="list-decimal space-y-2 pl-5">{j.steps.map((s,i)=><li key={i}>{s.say}</li>)}</ol>
              <fieldset className="my-4 space-y-2">
                <legend className="mb-1 font-bold">Audience</legend>
                <p className="text-sm text-slate-700">Choose according to the video's intended audience, not whether you want comments enabled.</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {([['yes', 'Made for kids'], ['no', 'Not made for kids']] as const).map(([value,label]) => <button key={value} type="button" aria-pressed={audiences[j.id]===value} disabled={busy} onClick={()=>setAudiences(prev=>({...prev,[j.id]:value}))} className={'min-h-12 cursor-pointer rounded-lg border-2 px-3 py-3 text-left font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-800 disabled:cursor-not-allowed '+(audiences[j.id]===value?'border-blue-800 bg-blue-100 text-blue-900':'border-slate-300 bg-white text-slate-800 hover:border-blue-500')}>
                    {audiences[j.id]===value ? '✓ ' : ''}{label}
                  </button>)}
                </div>
                {!audiences[j.id] && <p className="text-sm text-slate-600">Select an audience to enable approval.</p>}
              </fieldset>
              <button type="submit" disabled={busy || !audiences[j.id]} className="my-2 rounded bg-blue-800 p-2 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Approve public upload</button>
            </form> : <button disabled={busy} className={link} onClick={()=>send({action:'prepare',id:j.id,ready:false})}>Prepare script for review</button>}
            <button className="ml-3 text-red-700" disabled={busy} onClick={()=>send({action:'reject',id:j.id,ready:!!j.steps})}>Reject</button>
          </div>}
          <p className="font-bold">{j.created_at.slice(0,16).replace('T',' ')} UTC · {j.state === 'working' ? 'Processing' : j.state === 'review' ? 'Needs attention' : j.state === 'queued' && j.last_error ? 'Retry queued' : j.state}</p>
          <p>YouTube · {j.youtube_id ? <a target="_blank" rel="noreferrer" className={link} href={'https://studio.youtube.com/video/'+j.youtube_id+'/edit'}>Uploaded · {visibility[j.youtube_id] || 'Check visibility'} · Studio</a> : accounts.some(a => a.platform === 'youtube') ? 'No confirmed upload' : 'Disconnected'}</p>
          <p>Instagram · {j.instagram_id ? 'Published ✓' : accounts.some(a => a.platform === 'instagram') ? 'No confirmed upload' : 'Disconnected'}</p>
          {j.last_error && <p className="font-semibold text-orange-800">{j.last_error}</p>}
        </div>)}
      </section>
    </>}
  </main>;
}

