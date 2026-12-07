import { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { BrainCircuit, Car, Loader2, Plus, Send, Square, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { MODE_CHIPS, MODE_LABELS, MechanicMode, defaultMechanicMode, parseFaultCodes } from '@/lib/masterMechanic';

interface Msg { id: string | null; role: 'user' | 'assistant'; content: string; mode: MechanicMode; rating?: 'up' | 'down' | null; error?: boolean }
interface JobInfo {
  id: string; repair_order_number: string | null; service_type: string | null; fault_codes: string[];
  vehicle: { year: number | null; make: string | null; model: string | null; engine: string | null; vin: string | null } | null;
}

const FN_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-master-mechanic`;

interface Props { open: boolean; onOpenChange: (o: boolean) => void; appointmentId: string | null }

export default function MasterMechanicDrawer({ open, onOpenChange, appointmentId }: Props) {
  const { roles, user } = useAuth();
  const [mode, setMode] = useState<MechanicMode>('technician');
  const [job, setJob] = useState<JobInfo | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [input, setInput] = useState('');
  const [codeDraft, setCodeDraft] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const rolesKey = roles.join(',');

  // Load the work order badge and the saved conversation each time the drawer opens.
  useEffect(() => {
    if (!open || !user) return;
    let active = true;
    setMode(defaultMechanicMode(roles));
    setMessages([]); setJob(null); setInput(''); setCodeDraft('');
    stickRef.current = true;
    (async () => {
      setLoading(true);
      try {
        if (appointmentId) {
          const { data: a } = await supabase.from('appointments')
            .select('id, repair_order_number, service_type, fault_codes, vehicle_id').eq('id', appointmentId).maybeSingle();
          let vehicle: JobInfo['vehicle'] = null;
          if (a?.vehicle_id) {
            const { data: v } = await supabase.from('vehicles').select('year, make, model, engine, vin').eq('id', a.vehicle_id).maybeSingle();
            vehicle = v ?? null;
          }
          if (active && a) setJob({ id: a.id, repair_order_number: a.repair_order_number, service_type: a.service_type, fault_codes: a.fault_codes ?? [], vehicle });
        }
        const tq = supabase.from('ai_mechanic_threads').select('id');
        const { data: thread } = await (appointmentId ? tq.eq('appointment_id', appointmentId) : tq.is('appointment_id', null).eq('created_by', user.id)).maybeSingle();
        if (!thread || !active) return;
        const { data: rows } = await supabase.from('ai_mechanic_messages').select('id, role, mode, content')
          .eq('thread_id', thread.id).order('created_at', { ascending: true }).limit(200);
        const ids = (rows ?? []).filter((r) => r.role === 'assistant').map((r) => r.id);
        const ratings: Record<string, 'up' | 'down'> = {};
        if (ids.length) {
          const { data: fb } = await supabase.from('ai_mechanic_feedback').select('message_id, rating').eq('user_id', user.id).in('message_id', ids);
          for (const f of fb ?? []) ratings[f.message_id] = f.rating as 'up' | 'down';
        }
        if (active) setMessages((rows ?? []).map((r) => ({ id: r.id, role: r.role as Msg['role'], mode: r.mode as MechanicMode, content: r.content, rating: ratings[r.id] ?? null })));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, appointmentId, user?.id, rolesKey]);

  useEffect(() => { if (!open) abortRef.current?.abort(); }, [open]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages, loading]);

  const patchLast = (fn: (m: Msg) => Msg) => setMessages((prev) => prev.map((m, i) => (i === prev.length - 1 ? fn(m) : m)));

  const send = useCallback(async (text: string) => {
    const message = text.trim();
    if (!message || streaming) return;
    setInput('');
    stickRef.current = true;
    setMessages((prev) => [...prev, { id: null, role: 'user', content: message, mode }, { id: null, role: 'assistant', content: '', mode }]);
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(FN_URL, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token ?? ''}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({ mode, message, appointment_id: appointmentId }),
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => null);
        const msg = typeof err?.error === 'string' ? err.error : res.status === 401 ? 'Please sign in again.' : 'The assistant could not be reached. Try again.';
        patchLast((m) => ({ ...m, content: msg, error: true }));
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buffer.indexOf('\n\n')) >= 0) {
          const line = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 2);
          if (!line.startsWith('data:')) continue;
          let ev: { type: string; text?: string; message_id?: string | null; message?: string };
          try { ev = JSON.parse(line.slice(5)); } catch { continue; }
          if (ev.type === 'delta' && ev.text) patchLast((m) => ({ ...m, content: m.content + ev.text }));
          else if (ev.type === 'done') patchLast((m) => ({ ...m, id: ev.message_id ?? null }));
          else if (ev.type === 'error') patchLast((m) => (m.content
            ? { ...m, id: ev.message_id ?? null, content: `${m.content}\n\n_${ev.message}_` }
            : { ...m, content: ev.message || 'The assistant could not answer.', error: true }));
        }
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') patchLast((m) => (m.content ? m : { ...m, content: 'Connection lost. Try again.', error: true }));
    } finally {
      setStreaming(false);
      abortRef.current = null;
      setMessages((prev) => prev.filter((m, i) => !(i === prev.length - 1 && m.role === 'assistant' && !m.content)));
    }
  }, [appointmentId, mode, streaming]);

  const rate = async (msg: Msg, rating: 'up' | 'down') => {
    if (!msg.id || !user) return;
    const previous = msg.rating ?? null;
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, rating } : m)));
    const { error } = await supabase.from('ai_mechanic_feedback')
      .upsert({ message_id: msg.id, user_id: user.id, rating, updated_at: new Date().toISOString() }, { onConflict: 'message_id,user_id' });
    if (error) {
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, rating: previous } : m)));
      toast.error('Could not save your rating');
    }
  };

  const saveCodes = async (codes: string[]) => {
    if (!job) return;
    const before = job.fault_codes;
    setJob({ ...job, fault_codes: codes });
    const { error } = await supabase.from('appointments').update({ fault_codes: codes }).eq('id', job.id);
    if (error) { setJob({ ...job, fault_codes: before }); toast.error('Could not save fault codes'); }
  };
  const addCodes = () => {
    if (!job) return;
    const added = parseFaultCodes(codeDraft);
    if (!added.length) { if (codeDraft.trim()) toast.error('Enter codes like P0301'); return; }
    setCodeDraft('');
    saveCodes([...job.fault_codes, ...added.filter((c) => !job.fault_codes.includes(c))]);
  };

  const v = job?.vehicle;
  const vehicleName = v ? [v.year, v.make, v.model].filter(Boolean).join(' ') : '';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl p-0 flex flex-col gap-0 safe-pt safe-pb" onOpenAutoFocus={(e) => e.preventDefault()}>
        <SheetHeader className="px-4 pt-4 pb-3 border-b border-border space-y-3 text-left">
          <SheetTitle className="flex items-center gap-2 pr-8 font-display text-lg">
            <BrainCircuit className="h-5 w-5 text-accent" /> AI Master Mechanic
          </SheetTitle>
          <SheetDescription className="sr-only">Staff assistant for diagnosis and service writing</SheetDescription>
          <div role="tablist" aria-label="Assistant mode" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            {(['technician', 'admin'] as MechanicMode[]).map((m) => (
              <button
                key={m} role="tab" type="button" aria-selected={mode === m} disabled={streaming}
                onClick={() => setMode(m)}
                className={`rounded-md px-2 py-2 text-xs sm:text-sm font-medium transition-colors disabled:opacity-60 ${mode === m ? (m === 'technician' ? 'bg-primary text-primary-foreground shadow' : 'bg-accent text-accent-foreground shadow') : 'text-muted-foreground hover:text-foreground'}`}
              >
                {MODE_LABELS[m]}
              </button>
            ))}
          </div>
          {job && (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs space-y-2" data-testid="mechanic-context">
              <div className="flex items-start gap-2">
                <Car className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm text-foreground">{vehicleName || 'No vehicle linked'}</div>
                  <div className="text-muted-foreground">
                    Engine: <span className="text-foreground">{v?.engine || 'not recorded'}</span>
                  </div>
                  <div className="text-muted-foreground break-all">
                    VIN: <span className="text-foreground font-mono">{v?.vin || 'not recorded'}</span>
                  </div>
                </div>
                {job.repair_order_number && <span className="font-mono text-[10px] text-muted-foreground shrink-0">{job.repair_order_number}</span>}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground">Fault codes:</span>
                {job.fault_codes.length === 0 && <span className="text-muted-foreground italic">none logged</span>}
                {job.fault_codes.map((c) => (
                  <span key={c} className="inline-flex items-center gap-1 rounded-full bg-destructive/15 text-destructive border border-destructive/30 pl-2 pr-1 py-0.5 font-mono font-semibold">
                    {c}
                    <button type="button" aria-label={`Remove ${c}`} className="rounded-full hover:bg-destructive/20 p-0.5" onClick={() => saveCodes(job.fault_codes.filter((x) => x !== c))}>
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); addCodes(); }}>
                <Input value={codeDraft} onChange={(e) => setCodeDraft(e.target.value)} placeholder="Add codes, e.g. P0301 P0420" aria-label="Add fault codes" className="h-8 text-xs font-mono uppercase placeholder:normal-case placeholder:font-sans" />
                <Button type="submit" size="sm" variant="outline" className="h-8 px-2" aria-label="Save fault codes"><Plus className="h-4 w-4" /></Button>
              </form>
            </div>
          )}
        </SheetHeader>

        <div
          ref={scrollRef}
          onScroll={(e) => { const el = e.currentTarget; stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
          className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
        >
          {loading ? (
            <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
          ) : messages.length === 0 ? (
            <div className="text-center text-sm text-muted-foreground py-10 px-4 space-y-2">
              <BrainCircuit className="h-8 w-8 mx-auto text-accent/70" />
              <p className="text-foreground font-medium">{mode === 'technician' ? 'Ask for a test plan before reaching for parts.' : 'Ask for a customer explanation or intake questions.'}</p>
              <p>{job ? 'This vehicle and its fault codes are sent with every message.' : 'Open me from a work order to include the vehicle and fault codes automatically.'}</p>
            </div>
          ) : messages.map((m, i) => (
            m.role === 'user' ? (
              <div key={m.id ?? `u${i}`} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary text-primary-foreground px-3.5 py-2 text-sm whitespace-pre-wrap break-words">{m.content}</div>
              </div>
            ) : (
              <div key={m.id ?? `a${i}`} className="space-y-1">
                <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{m.mode === 'technician' ? 'Master Technician' : 'Service Advisor'}</div>
                <div className={`rounded-2xl rounded-bl-sm border px-3.5 py-2.5 text-sm break-words ${m.error ? 'border-destructive/40 bg-destructive/10 text-destructive' : 'border-border bg-card'}`}>
                  {m.content ? (
                    <div className="space-y-2 leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5 [&_h1]:font-bold [&_h2]:font-bold [&_h3]:font-semibold [&_h1]:text-base [&_h2]:text-base [&_strong]:text-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-muted [&_pre]:p-2 [&_table]:block [&_table]:overflow-x-auto [&_th]:border [&_th]:border-border [&_th]:px-2 [&_th]:py-1 [&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1 [&_a]:text-primary [&_a]:underline">
                      <ReactMarkdown>{m.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…</span>
                  )}
                </div>
                {m.id && !m.error && (
                  <div className="flex items-center gap-1">
                    <button type="button" aria-label="Helpful" aria-pressed={m.rating === 'up'} onClick={() => rate(m, 'up')}
                      className={`tap-44 inline-flex items-center justify-center rounded-md h-8 w-8 transition-colors ${m.rating === 'up' ? 'bg-primary/20 text-primary' : 'text-muted-foreground hover:text-foreground hover:bg-muted'}`}>
                      <ThumbsUp className="h-4 w-4" />
                    </button>
                    <button type="button" aria-label="Not helpful" aria-pressed={m.rating === 'down'} onClick={() => rate(m, 'down')}
                      className={`tap-44 inline-flex items-center justify-center rounded-md h-8 w-8 transition-colors ${m.rating === 'down' ? 'bg-destructive/20 text-destructive' : 'text-muted-foreground hover:text-foreground hover:bg-muted'}`}>
                      <ThumbsDown className="h-4 w-4" />
                    </button>
                    {m.rating && <span className="text-[11px] text-muted-foreground ml-1">Saved</span>}
                  </div>
                )}
              </div>
            )
          ))}
        </div>

        <div className="border-t border-border px-4 pt-3 pb-4 space-y-2 bg-background">
          <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
            {MODE_CHIPS[mode].map((chip) => (
              <button key={chip} type="button" disabled={streaming} onClick={() => send(chip)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${mode === 'technician' ? 'border-primary/40 text-primary hover:bg-primary/10' : 'border-accent/50 text-accent hover:bg-accent/10'}`}>
                {chip}
              </button>
            ))}
          </div>
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <Textarea
              value={input} onChange={(e) => setInput(e.target.value)} rows={2} maxLength={4000}
              placeholder={mode === 'technician' ? 'Describe the symptom, codes or test results…' : 'What do you need to explain or ask the customer?'}
              aria-label="Message the AI Master Mechanic"
              className="min-h-[52px] max-h-40 resize-none text-base sm:text-sm"
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && window.innerWidth >= 640) { e.preventDefault(); send(input); } }}
            />
            {streaming ? (
              <Button type="button" variant="outline" className="h-[52px] px-4" onClick={() => abortRef.current?.abort()} aria-label="Stop">
                <Square className="h-4 w-4 fill-current" />
              </Button>
            ) : (
              <Button type="submit" className="h-[52px] px-4" disabled={!input.trim()} aria-label="Send">
                <Send className="h-4 w-4" />
              </Button>
            )}
          </form>
          <p className="text-[10px] text-muted-foreground">Verify exact specs, torque values and wiring in OEM service data before acting.</p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
