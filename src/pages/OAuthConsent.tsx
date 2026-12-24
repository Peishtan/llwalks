import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import llAvatar from '@/assets/ll-avatar-transparent.png';

type Details = { client?: { name?: string; client_name?: string }; redirect_uri?: string; redirect_url?: string; redirect_to?: string; scope?: string };
type OAuthResult = { data: Details | null; error: { message: string } | null };
// The approval methods are newer than some published type definitions, so they are described here.
const oauth = (supabase.auth as unknown as { oauth: {
  getAuthorizationDetails: (id: string) => Promise<OAuthResult>;
  approveAuthorization: (id: string) => Promise<OAuthResult>;
  denyAuthorization: (id: string) => Promise<OAuthResult>;
} }).oauth;

const SCOPE_LABELS: Record<string, string> = { email: 'Share your email address', profile: 'Share your basic profile', openid: 'Confirm who you are' };
const loginUrl = () => '/auth?next=' + encodeURIComponent(window.location.pathname + window.location.search);

export default function OAuthConsent() {
  const [params] = useSearchParams();
  const authorizationId = params.get('authorization_id') ?? '';
  const [details, setDetails] = useState<Details | null>(null);
  const [email, setEmail] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!authorizationId) return setLoadError('This connection link is incomplete. Start the connection again from your assistant.');
      try {
        const { data: sess } = await supabase.auth.getSession();
        if (!active) return;
        if (!sess.session) { window.location.href = loginUrl(); return; }
        setEmail(sess.session.user.email ?? '');
        const { data, error } = await oauth.getAuthorizationDetails(authorizationId);
        if (!active) return;
        if (error || !data) return setLoadError('This connection request has expired or is no longer valid. Start the connection again from your assistant.');
        const immediate = data.redirect_url ?? data.redirect_to;
        if (immediate && !data.client) { window.location.href = immediate; return; }
        setDetails(data);
      } catch {
        if (active) setLoadError('Could not load this connection request. Check your connection and try again.');
      }
    })();
    return () => { active = false; };
  }, [authorizationId]);

  async function decide(approve: boolean) {
    setBusy(true); setActionError(null);
    try {
      const { data, error } = approve ? await oauth.approveAuthorization(authorizationId) : await oauth.denyAuthorization(authorizationId);
      const target = data?.redirect_url ?? data?.redirect_to;
      if (error || !target) throw new Error('failed');
      window.location.href = target;
    } catch {
      setBusy(false);
      setActionError(approve ? 'Could not approve the connection. Please try again.' : 'Could not cancel the connection. Please try again.');
    }
  }

  async function switchAccount() {
    await supabase.auth.signOut();
    window.location.href = loginUrl();
  }

  const clientName = details?.client?.name ?? details?.client?.client_name ?? 'An assistant';
  const scopes = (details?.scope ?? '').split(/\s+/).filter(Boolean);

  return (
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center"><img src={llAvatar} alt="LL" className="w-16 h-16 mx-auto" /></div>
        <Card className="border-2 border-border shadow-lg"><CardContent className="p-5 space-y-4">
          {loadError ? <div role="alert" className="space-y-3">
            <h1 className="font-display text-xl font-bold">Connection unavailable</h1>
            <p className="text-sm">{loadError}</p>
            <Button asChild variant="outline" className="h-11 w-full"><Link to="/">Back to LL Walks</Link></Button>
          </div> : !details ? <p role="status">Loading connection request…</p> : <>
            <h1 className="font-display text-xl font-bold break-words">Connect {clientName} to LL Walks</h1>
            <p className="text-sm">This lets {clientName} use LL Walks as you.</p>
            <div className="rounded-xl bg-muted p-3 text-sm space-y-1">
              <p className="text-muted-foreground">Signed in as</p>
              <p className="font-semibold break-all">{email || 'your account'}</p>
              <button type="button" onClick={switchAccount} disabled={busy} className="min-h-11 underline text-sm">Use a different account</button>
            </div>
            <div className="text-sm space-y-2">
              <h2 className="font-display font-bold">{clientName} will be able to</h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>See today’s activities, walked days and streak</li>
                <li>Log walks with weather, pee, poop and notes</li>
                <li>Delete your activity entries</li>
                {scopes.map(scope => <li key={scope}>{SCOPE_LABELS[scope] ?? `Additional permission requested: ${scope}`}</li>)}
              </ul>
            </div>
            {details.redirect_uri && <p className="text-xs text-muted-foreground break-all">After you decide, you’ll return to {details.redirect_uri}</p>}
            <p className="text-xs text-muted-foreground">It can only reach your own entries. This does not bypass LL Walks’ permissions.</p>
            {actionError && <p role="alert" className="text-sm font-semibold text-destructive">{actionError}</p>}
            <div className="flex flex-col gap-2">
              <Button className="h-11 w-full" disabled={busy} onClick={() => decide(true)}>{busy ? 'Working…' : 'Approve'}</Button>
              <Button variant="outline" className="h-11 w-full" disabled={busy} onClick={() => decide(false)}>Cancel connection</Button>
            </div>
          </>}
        </CardContent></Card>
      </div>
    </main>
  );
}
