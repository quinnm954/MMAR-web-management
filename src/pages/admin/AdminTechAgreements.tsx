import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Copy, Plus, Printer, Trash2, Pencil, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import SignaturePad from '@/components/financing/SignaturePad';
import TechAgreementDocument from '@/components/TechAgreementDocument';
import { AGREEMENT_VERSION, CONTRACTOR_RATE, materialAgreementLocked, PAYMENT_METHODS, paymentScheduleComplete, WEEKDAYS } from '@/lib/techAgreement';
import type { Tables } from '@/integrations/supabase/types';
import { technicianInvitationLink, TECHNICIAN_INVITATION_ORIGIN } from '@/lib/technicianInvitation';

type Row = Tables<'technician_agreements'>;
const blank = { tech_name: '', tech_phone: '', tech_email: '', tech_address: '', cashapp_handle: '', hourly_rate: String(CONTRACTOR_RATE),
  effective_date: new Date().toISOString().slice(0, 10), employee_id: '', payment_method: '', payment_handle: '', payment_day: '', pay_period: '' };
type Employee = { id: string; full_name: string; phone: string | null; email: string | null };

export default function AdminTechAgreements() {
  const [rows, setRows] = useState<Row[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [form, setForm] = useState(blank);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<Row | null>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const [signer, setSigner] = useState('Michael Quinn');
  const [saving, setSaving] = useState(false);
  const [searchParams] = useSearchParams();
  const load = async () => {
    const { data, error } = await supabase.from('technician_agreements').select('*').order('created_at', { ascending: false });
    if (error) toast.error(error.message);
    setRows(data ?? []);
  };
  useEffect(() => {
    load();
    supabase.from('employees').select('id, full_name, phone, email').eq('is_active', true).order('full_name').then(({ data }) => {
      const list = (data ?? []) as Employee[];
      setEmployees(list);
      const emp = list.find(e => e.id === searchParams.get('employee'));
      if (emp) { setForm({ ...blank, employee_id: emp.id, tech_name: emp.full_name, tech_phone: emp.phone ?? '', tech_email: emp.email ?? '' }); setOpen(true); }
    });
  }, []);

  const link = (r: Row) => `${TECHNICIAN_INVITATION_ORIGIN}/tech-agreement/${r.token}`;
  const invite = async (r: Row) => {
    if (!r.tech_email?.trim() || !paymentScheduleComplete(r)) return toast.error('Add the contractor email and complete the payment schedule first');
    if (!confirm(`Create a technician signup invitation for ${r.tech_name}? Any previous unused invitation will be replaced.`)) return;
    const { data, error } = await supabase.rpc('issue_technician_invitation', { _agreement_id: r.id });
    if (error) return toast.error(error.message);
    const url = typeof data === 'string' ? technicianInvitationLink(data) : null;
    if (!url) return toast.error('Invitation could not be created');
    try { await navigator.clipboard.writeText(url); toast.success('Technician signup link copied — valid for 14 days'); }
    catch { window.prompt('Copy this technician signup link:', url); }
  };
  const revokeInvite = async (r: Row) => {
    if (!confirm(`Revoke unused technician signup invitations for ${r.tech_name}?`)) return;
    const { error } = await supabase.rpc('revoke_technician_invitations', { _agreement_id: r.id });
    if (error) toast.error(error.message); else toast.success('Unused invitations revoked');
  };
  const copyLink = async (r: Row) => {
    try { await navigator.clipboard.writeText(link(r)); toast.success('Signing link copied'); }
    catch { toast.error('Could not copy the link. Please try again.'); }
  };
  const pickEmployee = (id: string) => {
    const emp = employees.find(e => e.id === id);
    if (emp) setForm({ ...form, employee_id: id, tech_name: emp.full_name, tech_phone: emp.phone ?? '', tech_email: emp.email ?? '' });
  };
  const edit = (r: Row) => {
    if (materialAgreementLocked(r)) return;
    setEditing(r);
    setForm({ ...blank, tech_name: r.tech_name, tech_phone: r.tech_phone ?? '', tech_email: r.tech_email ?? '', tech_address: r.tech_address ?? '',
      cashapp_handle: r.cashapp_handle ?? '', hourly_rate: String(r.hourly_rate), effective_date: r.effective_date, employee_id: r.employee_id ?? '',
      payment_method: r.payment_method ?? '', payment_handle: r.payment_handle ?? '', payment_day: r.payment_day ?? '', pay_period: r.pay_period ?? '' });
    setOpen(true);
  };
  const create = async () => {
    if (!form.tech_name.trim()) return toast.error('Technician legal name is required');
    const version = editing?.agreement_version ?? AGREEMENT_VERSION;
    if (!paymentScheduleComplete({ ...form, agreement_version: version })) return toast.error('Complete the payment method, handle, weekly day and covered work period');
    setSaving(true);
    const payload = { ...form, tech_name: form.tech_name.trim(), employee_id: form.employee_id || null,
      hourly_rate: version >= 2 ? CONTRACTOR_RATE : Number(form.hourly_rate),
      payment_method: form.payment_method || null, payment_handle: form.payment_handle.trim() || null,
      payment_day: form.payment_day || null, pay_period: form.pay_period.trim() || null };
    const { data: u } = await supabase.auth.getUser();
    const result = editing
      ? await supabase.from('technician_agreements').update(payload).eq('id', editing.id).select().single()
      : await supabase.from('technician_agreements').insert({ ...payload, agreement_version: AGREEMENT_VERSION, created_by: u.user?.id }).select().single();
    setSaving(false);
    if (result.error) return toast.error(result.error.message);
    setOpen(false); setForm(blank); setEditing(null); await load(); setView(result.data);
    if (!editing) await copyLink(result.data);
    toast.success(editing ? 'Unsigned agreement updated' : 'Agreement created');
  };
  const companySign = async (sig: string) => {
    if (!view || view.company_signed_at) return;
    if (!paymentScheduleComplete(view)) return toast.error('Complete the weekly payment schedule before signing');
    if (!signer.trim()) return toast.error('Company signer name and title are required');
    const { data, error } = await supabase.from('technician_agreements').update({ company_signature: sig,
      company_signer_name: signer.trim(), company_signed_at: new Date().toISOString() }).eq('id', view.id).eq('updated_at', view.updated_at).select().single();
    if (error) {
      toast.error(error.code === 'PGRST116' ? 'The agreement changed. Reopen it and review the current terms before signing.' : error.message);
      await load();
      return;
    }
    setView(data); load(); toast.success('Company signature saved');
  };
  const remove = async (r: Row) => {
    if (materialAgreementLocked(r) || !confirm(`Delete unsigned agreement for ${r.tech_name}?`)) return;
    const { error } = await supabase.from('technician_agreements').delete().eq('id', r.id);
    if (error) return toast.error(error.message);
    if (view?.id === r.id) setView(null);
    load();
  };
  const statusLabel = (r: Row) => r.tech_signed_at && r.company_signed_at ? 'Fully signed' : r.tech_signed_at ? 'Tech signed' : r.company_signed_at ? 'Awaiting tech' : 'Awaiting signatures';
  const currentForm = (editing?.agreement_version ?? AGREEMENT_VERSION) >= 2;

  return (
    <main className="min-h-screen bg-background p-4 sm:p-8 print:p-0">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <Link to="/admin/dashboard" className="text-sm text-muted-foreground inline-flex items-center gap-1"><ArrowLeft className="h-4 w-4" /> Admin</Link>
            <h1 className="text-2xl font-bold">Technician Agreements</h1>
            <p className="text-sm text-muted-foreground">Independent contractor agreements · weekly flat-rate pay</p>
          </div>
          <Button onClick={() => { setEditing(null); setForm(blank); setOpen(true); }}><Plus className="h-4 w-4 mr-1" /> New agreement</Button>
        </div>
        <p className="border-l-2 border-accent pl-3 text-sm text-muted-foreground print:hidden">Legal draft: obtain Florida attorney and insurance review before using this agreement. Signed terms remain unchanged; create a new agreement to replace them.</p>
        <div className="rounded-lg border border-border divide-y divide-border print:hidden">
          {rows.length === 0 && <p className="p-6 text-sm text-muted-foreground">No agreements yet.</p>}
          {rows.map(r => (
            <div key={r.id} className="p-4 flex flex-wrap items-center gap-3 justify-between">
              <div className="min-w-0">
                <p className="font-medium break-words">{r.tech_name}</p>
                <p className="text-xs text-muted-foreground">${Number(r.hourly_rate).toFixed(2)}/labor hr · {r.agreement_version >= 2 ? 'Weekly' : 'Legacy'} · Version {r.agreement_version} · {r.effective_date}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={r.status === 'completed' ? 'default' : 'secondary'}>{statusLabel(r)}</Badge>
                <Button size="sm" variant="outline" onClick={() => copyLink(r)}><Copy className="h-4 w-4 mr-1" /> Link</Button>
                <Button size="sm" variant="outline" onClick={() => invite(r)}><Copy className="h-4 w-4 mr-1" /> Technician signup link</Button>
                <Button size="sm" onClick={() => { setView(r); setSigner(r.company_signer_name || 'Michael Quinn'); }}>Open</Button>
                <Button size="icon" variant="ghost" aria-label="Delete unsigned agreement" title={materialAgreementLocked(r) ? 'Signed agreements are retained' : 'Delete unsigned agreement'} disabled={materialAgreementLocked(r)} onClick={() => remove(r)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
          ))}
        </div>
        {view && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 print:hidden">
              <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4 mr-1" /> Print / Save PDF</Button>
              <Button variant="outline" onClick={() => copyLink(view)}><Copy className="h-4 w-4 mr-1" /> Copy signing link</Button>
              <Button variant="outline" onClick={() => invite(view)}><Copy className="h-4 w-4 mr-1" /> Copy technician signup link</Button>
              <Button variant="ghost" onClick={() => revokeInvite(view)}>Revoke unused invitations</Button>
              {!materialAgreementLocked(view) && <Button variant="outline" onClick={() => edit(view)}><Pencil className="h-4 w-4 mr-1" /> Edit unsigned agreement</Button>}
              <Button variant="ghost" onClick={() => setView(null)}>Close</Button>
            </div>
            {materialAgreementLocked(view) && <p className="text-sm text-muted-foreground flex items-center gap-2 print:hidden"><ShieldCheck className="h-4 w-4 shrink-0" /> This agreement’s signed terms are locked.</p>}
            <TechAgreementDocument a={{ ...view, tech_initials: view.tech_initials as Record<string, string> }} />
            {!view.company_signed_at && (
              <div className="agreement-signing border-t border-border pt-4 space-y-3 print:hidden">
                <h2 className="font-semibold">Company signature</h2>
                {!paymentScheduleComplete(view) ? <p role="alert" className="text-sm">Complete the weekly payment schedule using Edit unsigned agreement before signing.</p> : <>
                  <div className="space-y-1 max-w-sm"><Label htmlFor="signer">Signer name &amp; title</Label><Input id="signer" value={signer} onChange={e => setSigner(e.target.value)} /></div>
                  <SignaturePad width={320} height={130} label="Sign for the company" onSignatureComplete={companySign} />
                </>}
              </div>
            )}
          </div>
        )}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? 'Edit unsigned agreement' : 'New technician agreement'}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="space-y-1">
              <Label>Linked technician record</Label>
              <Select value={form.employee_id} onValueChange={pickEmployee}><SelectTrigger><SelectValue placeholder="Select a technician (optional)" /></SelectTrigger><SelectContent>{employees.map(e => <SelectItem key={e.id} value={e.id}>{e.full_name}</SelectItem>)}</SelectContent></Select>
            </div>
            {([['tech_name', 'Technician full legal name'], ['tech_phone', 'Phone'], ['tech_email', 'Email'], ['tech_address', 'Address'], ['effective_date', 'Effective date']] as const).map(([k, l]) => (
              <div key={k} className="space-y-1"><Label htmlFor={k}>{l}</Label><Input id={k} type={k === 'effective_date' ? 'date' : k === 'tech_email' ? 'email' : 'text'} value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} /></div>
            ))}
            {currentForm ? <fieldset className="border-t border-border pt-3 space-y-3">
              <legend className="font-semibold text-sm">Weekly payment schedule</legend>
              <p className="text-sm">$50.00 per assigned-job approved labor hour · no payment holds</p>
              <div className="space-y-1"><Label>Payment method</Label><Select value={form.payment_method} onValueChange={payment_method => setForm({ ...form, payment_method })}><SelectTrigger><SelectValue placeholder="Choose Cash App or Venmo" /></SelectTrigger><SelectContent>{PAYMENT_METHODS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label htmlFor="payment_handle">Recipient handle</Label><Input id="payment_handle" value={form.payment_handle} onChange={e => setForm({ ...form, payment_handle: e.target.value })} /></div>
              <div className="space-y-1"><Label>Weekly payment day</Label><Select value={form.payment_day} onValueChange={payment_day => setForm({ ...form, payment_day })}><SelectTrigger><SelectValue placeholder="Choose the agreed day" /></SelectTrigger><SelectContent>{WEEKDAYS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1"><Label htmlFor="pay_period">Covered work period</Label><Input id="pay_period" value={form.pay_period} onChange={e => setForm({ ...form, pay_period: e.target.value })} /><p className="text-xs text-muted-foreground">Enter the agreed workweek and its relationship to the payment day.</p></div>
            </fieldset> : <p className="text-sm text-muted-foreground">Legacy agreement: original compensation terms are preserved.</p>}
            <Button disabled={saving} onClick={create}>{saving ? 'Saving…' : editing ? 'Save unsigned agreement' : 'Create & copy signing link'}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
