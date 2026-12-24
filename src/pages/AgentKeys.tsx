import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import BottomNav from '@/components/BottomNav';
import { ArrowLeft, KeyRound, Copy } from 'lucide-react';
import { toast } from 'sonner';

type AgentKey = { id: string; name: string; prefix: string; created_at: string; revoked_at: string | null };
export default function AgentKeys() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [revealed, setRevealed] = useState<{ key: string; id: string; userId: string } | null>(null);
  const currentKey = revealed?.userId === user?.id ? revealed : null;
  const endpoint = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/agent-api`;
  const keys = useQuery({ queryKey: ['agent-keys', user?.id], enabled: !!user, queryFn: async () => {
    const { data, error } = await supabase.functions.invoke('agent-api/keys', { method: 'GET' });
    if (error) throw error;
    return data.keys as AgentKey[];
  } });
  const create = useMutation({ mutationFn: async () => {
    const { data, error } = await supabase.functions.invoke('agent-api/keys', { body: { name: name.trim() } });
    if (error) throw error;
    return { ...data, userId: user!.id };
  }, onSuccess: data => { setRevealed(data); setName(''); queryClient.invalidateQueries({ queryKey: ['agent-keys', user?.id] }); }, onError: () => toast.error('Could not create key. Please try again.') });
  const revoke = useMutation({ mutationFn: async (id: string) => {
    const { error } = await supabase.functions.invoke(`agent-api/keys/${id}`, { method: 'DELETE' });
    if (error) throw error;
    return id;
  }, onSuccess: id => { if (revealed?.id === id) setRevealed(null); queryClient.invalidateQueries({ queryKey: ['agent-keys', user?.id] }); toast.success('Key revoked'); }, onError: () => toast.error('Could not revoke key. Please try again.') });
  return <div className="min-h-screen bg-background pb-20 text-foreground">
    <header className="border-b border-border"><div className="max-w-lg mx-auto px-4 py-3 flex items-center gap-3">
      <Button asChild variant="ghost" className="h-11 w-11 p-0"><Link to="/" aria-label="Back to Path"><ArrowLeft /></Link></Button>
      <KeyRound className="w-5 h-5" /><h1 className="font-display text-xl font-bold">Agent keys</h1>
    </div></header>
    <main className="max-w-lg mx-auto px-4 py-6 space-y-5">
      {loading ? <p role="status">Loading account…</p> : !user ? <Card><CardContent className="p-5 space-y-3"><p>Sign in to create and revoke agent keys.</p><Button asChild className="h-11"><Link to="/auth">Login</Link></Button></CardContent></Card> : <>
        <p className="text-sm text-muted-foreground">Give your agent access to your walks without using the screen. Each key can read, log, and delete your activities. Keep it private.</p>
        <Card><CardContent className="p-5"><form onSubmit={e => { e.preventDefault(); if (name.trim() && !currentKey) create.mutate(); }} className="space-y-3">
          <label htmlFor="key-name" className="text-sm font-semibold">Key name</label>
          <Input id="key-name" className="h-11" placeholder="Home agent" maxLength={80} value={name} onChange={e => setName(e.target.value)} required />
          <Button type="submit" className="h-11 w-full" disabled={!name.trim() || create.isPending || !!currentKey}>{create.isPending ? 'Creating…' : 'Create key'}</Button>
        </form></CardContent></Card>
        {currentKey && <Card><CardContent className="p-5 space-y-3"><h2 className="font-display font-bold">Save your key now</h2><p className="text-sm text-muted-foreground">This is the only time the full key is shown. Copy it into your agent’s private credential settings.</p>
          <code data-testid="new-agent-key" className="block break-all rounded-xl bg-muted p-3 text-sm">{currentKey.key}</code>
          <div className="flex flex-wrap gap-2"><Button className="h-11" onClick={async () => { try { await navigator.clipboard.writeText(currentKey.key); toast.success('Key copied'); } catch { toast.error('Copy failed. Select and copy the key above.'); } }}><Copy />Copy key</Button><Button variant="outline" className="h-11" onClick={() => setRevealed(null)}>I saved my key</Button></div>
        </CardContent></Card>}
        <section className="space-y-3"><h2 className="font-display font-bold">Your keys</h2>
          {keys.isPending ? <p role="status">Loading keys…</p> : keys.isError ? <div role="alert"><p>Could not load keys.</p><Button variant="outline" className="h-11 mt-2" onClick={() => keys.refetch()}>Try again</Button></div> : !keys.data?.length ? <p className="text-sm text-muted-foreground">No keys yet. Create one above to connect your agent.</p> : keys.data.map(key => <Card key={key.id}><CardContent className="p-4 flex items-center justify-between gap-3"><div className="min-w-0"><h3 className="font-semibold break-words">{key.name}</h3><p className="text-xs text-muted-foreground">{key.prefix}… · {key.revoked_at ? 'Revoked' : 'Active'}</p></div>{!key.revoked_at && <Button variant="outline" className="h-11 shrink-0" aria-label={`Revoke ${key.name}`} disabled={revoke.isPending} onClick={() => { if (window.confirm(`Revoke “${key.name}”? Your agent will lose access immediately.`)) revoke.mutate(key.id); }}>Revoke</Button>}</CardContent></Card>)}
          <p className="text-xs text-muted-foreground">Showing the latest 100 keys.</p>
        </section>
        <Card><CardContent className="p-5 space-y-3 text-sm"><h2 className="font-display font-bold">Connect your agent</h2><p>Base URL</p><code className="block break-all bg-muted p-3 rounded-xl">{endpoint}</code><p>Send your key in the <code>X-Agent-Key</code> header.</p><ul className="space-y-2"><li><code>POST /walk</code> — log a walk</li><li><code>GET /status</code> — today’s activities, walked days, and streak</li><li><code>DELETE /activity/:id</code> — delete one entry</li></ul><pre className="whitespace-pre-wrap break-all bg-muted p-3 rounded-xl text-xs">{'{\n  "weather": "rain",\n  "peed": true,\n  "pooped": false,\n  "accident": false,\n  "notes": "A short evening walk"\n}'}</pre><p className="text-muted-foreground">Weather: sun, cloudy, rain, or snow. Set accident to true for an indoor accident. Optional date: YYYY-MM-DD (Seattle time, no future dates). Without a date, the current time is used. Notes: up to 1,000 characters. Each POST creates a new walk; check status before retrying an uncertain save.</p></CardContent></Card>
      </>}
    </main><BottomNav />
  </div>;
}
