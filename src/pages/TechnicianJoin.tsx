import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Wrench, MailCheck } from 'lucide-react';
import { PLATFORM_BRAND } from '@/lib/brand';
import { technicianAgreementDestination, technicianInvitationPath } from '@/lib/technicianInvitation';
import { z } from 'zod';

const credentials = z.object({ email: z.string().trim().email().max(255), password: z.string().min(8).max(128) });
export default function TechnicianJoin() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const { user, isLoading, signOut, refreshRoles } = useAuth();
  const [valid, setValid] = useState<boolean | null>(null);
  const [mode, setMode] = useState('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const path = technicianInvitationPath(token);

  useEffect(() => {
    document.title = `Technician signup | ${PLATFORM_BRAND.name}`;
    let active = true;
    setValid(null);
    if (!path) { setValid(false); return; }
    supabase.rpc('check_technician_invitation', { _token: token }).then(({ data, error: failure }) => {
      if (!active) return;
      setValid(failure ? null : data === true);
      if (failure) setError('Unable to check this invitation. Please try again.');
    });
    return () => { active = false; };
  }, [token, path, retry]);

  useEffect(() => {
    if (isLoading || !user || !valid) return;
    let active = true;
    setBusy(true); setError('');
    (async () => {
      const { data, error: failure } = await supabase.rpc('redeem_technician_invitation', { _token: token });
      if (!active) return;
      if (failure) { setError(failure.message); setBusy(false); return; }
      const result = data as { token?: string } | null;
      if (!result?.token) { setError('The agreement could not be opened. Please try again.'); setBusy(false); return; }
      // Refresh the role provider before opening the protected technician workspace.
      await refreshRoles();
      if (active) navigate(technicianAgreementDestination(result.token), { replace: true });
    })();
    return () => { active = false; };
  }, [user?.id, isLoading, valid, token, navigate, retry]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    const parsed = credentials.safeParse({ email, password });
    if (!parsed.success) { setError('Enter a valid email and a password of at least 8 characters.'); return; }
    if (!parsed.data.email || !parsed.data.password) return;
    const login = { email: parsed.data.email, password: parsed.data.password };
    if (mode === 'signup' && (name.trim().length < 2 || name.trim().length > 100)) { setError('Enter your full legal name.'); return; }
    if (!path) return;
    setBusy(true);
    if (mode === 'signup') {
      const { data, error: failure } = await supabase.auth.signUp({ ...login,
        options: { emailRedirectTo: `${window.location.origin}${path}`, data: { full_name: name.trim() } } });
      if (failure) setError(failure.message);
      else if (!data.session) setConfirmation(true);
    } else {
      const { error: failure } = await supabase.auth.signInWithPassword(login);
      if (failure) setError(failure.message);
    }
    setBusy(false);
  };

  return <main className="min-h-screen bg-background px-4 py-10 flex justify-center items-center">
    <section className="w-full max-w-md space-y-6">
      <header className="text-center space-y-2"><Wrench className="mx-auto h-9 w-9 text-primary" />
        <h1 className="text-2xl font-bold">{PLATFORM_BRAND.name}</h1><p className="text-muted-foreground">Technician invitation</p></header>
      {isLoading || (valid === null && !error) ? <Loader2 aria-label="Checking invitation" className="mx-auto animate-spin text-primary" /> : valid === false ?
        <p role="alert">This invitation is invalid, expired or revoked. Ask Mike for a new technician signup link.</p> : <>
        {error && <p role="alert" className="text-destructive break-words">{error}</p>}
        {valid === null ? <Button onClick={() => { setError(''); setRetry(r => r + 1); }}>Try again</Button> : user ?
          <div className="space-y-3"><p className="break-words">Signed in as {user.email}</p>
            {busy ? <p className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Opening your agreement…</p> : <>
              <Button onClick={() => setRetry(r => r + 1)}>Try again</Button>
              <Button variant="outline" onClick={async () => { await signOut(); setError(''); }}>Use a different account</Button></>}
          </div> : <>
          {confirmation && <div role="status" className="space-y-2 border-l-2 border-primary pl-3"><MailCheck className="h-6 w-6 text-primary" /><p>Check your email to confirm your account. The confirmation link will bring you back to your agreement.</p></div>}
          <Tabs value={mode} onValueChange={setMode}><TabsList className="grid w-full grid-cols-2"><TabsTrigger value="signup">Create account</TabsTrigger><TabsTrigger value="signin">Sign in</TabsTrigger></TabsList></Tabs>
          <form onSubmit={submit} className="space-y-4">
            {mode === 'signup' && <div className="space-y-2"><Label htmlFor="tech-name">Full legal name</Label><Input id="tech-name" autoComplete="name" required maxLength={100} value={name} onChange={e => setName(e.target.value)} /></div>}
            <div className="space-y-2"><Label htmlFor="tech-email">Invited email</Label><Input id="tech-email" type="email" autoComplete="email" autoCapitalize="none" required value={email} onChange={e => setEmail(e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="tech-password">Password</Label><Input id="tech-password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={8} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} /></div>
            <Button type="submit" className="w-full" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === 'signup' ? 'Create technician account' : 'Sign in & open agreement'}</Button>
            {mode === 'signin' && <Button type="button" variant="link" className="w-full" onClick={async () => {
              if (!z.string().email().safeParse(email).success || !path) { setError('Enter your invited email first.'); return; }
              const { error: failure } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/set-password` });
              if (failure) setError(failure.message); else setError('Password reset email sent. Return to this invitation after resetting your password.');
            }}>Forgot password?</Button>}
          </form></>}
      </>}
    </section>
  </main>;
}
