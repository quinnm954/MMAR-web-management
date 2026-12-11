import { useCallback, useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { receptionistFlags, receptionistOn } from '@/lib/receptionistSwitch';

/** One-tap on/off for the AI receptionist (calls and texts), shown at the top of the Phone lists. */
export default function ReceptionistSwitch() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from('phone_settings').select('ai_enabled, ai_sms_enabled').eq('id', 1).maybeSingle();
    if (data) setOn(receptionistOn(data));
  }, []);

  useEffect(() => {
    void load();
    const refresh = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [load]);

  if (on === null) return null;

  const toggle = async (next: boolean) => {
    setBusy(true);
    setOn(next);
    const { data, error } = await supabase.from('phone_settings').update(receptionistFlags(next)).eq('id', 1).select('id');
    setBusy(false);
    if (error || !data?.length) {
      setOn(!next);
      toast.error(error?.message || 'Could not change the receptionist setting');
      return;
    }
    toast.success(next ? 'AI receptionist is on' : 'AI receptionist is off — calls and texts come straight to you');
  };

  return (
    <div className={cn('mt-3 flex items-center gap-3 rounded-[12px] px-3 py-2.5', on ? 'bg-[hsl(var(--ios-fill))]' : 'bg-destructive/15 ring-1 ring-destructive/40')}>
      <Bot className={cn('h-5 w-5 shrink-0', on ? 'text-[hsl(var(--ios-blue))]' : 'text-destructive')} />
      <label htmlFor="receptionist-switch" className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold leading-tight">AI receptionist {on ? 'on' : 'is off'}</span>
        <span className="block text-[12px] leading-snug text-[hsl(var(--ios-label-2))]">
          {on ? 'Answers missed calls and texts.' : 'Missed callers hear your "send a text" message. Texts get no auto-reply.'}
        </span>
      </label>
      <Switch id="receptionist-switch" checked={on} disabled={busy} onCheckedChange={toggle} aria-label="AI receptionist" />
    </div>
  );
}
