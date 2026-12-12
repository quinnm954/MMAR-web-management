import { buildAgreementSnapshot, readAgreementSnapshot, type AgreementSnapshot } from '@/lib/techAgreement';

export type TechAgreementRecord = {
  id?: string;
  tech_name: string;
  tech_phone?: string | null;
  tech_email?: string | null;
  tech_address?: string | null;
  cashapp_handle?: string | null;
  hourly_rate: number;
  effective_date: string;
  company_signer_name?: string | null;
  company_signature?: string | null;
  company_signed_at?: string | null;
  tech_signature?: string | null;
  tech_signed_name?: string | null;
  tech_signed_at?: string | null;
  tech_initials?: Record<string, string> | null;
  agreement_version?: number;
  agreement_snapshot?: unknown;
  payment_method?: string | null;
  payment_handle?: string | null;
  payment_day?: string | null;
  pay_period?: string | null;
};

export function documentSnapshot(a: TechAgreementRecord): AgreementSnapshot | null {
  return readAgreementSnapshot(a.agreement_snapshot) ?? (a.agreement_version === 1 || a.agreement_version === undefined
    ? buildAgreementSnapshot(1, a.hourly_rate) : null);
}
const fmt = (d?: string | null) => d ? new Date(d).toLocaleString('en-US', { timeZone: 'America/New_York' }) + ' ET' : '';

export default function TechAgreementDocument({ a, initialsSlot }: {
  a: TechAgreementRecord;
  initialsSlot?: (key: string) => React.ReactNode;
}) {
  const snapshot = documentSnapshot(a);
  if (!snapshot) return <p role="alert">The saved agreement could not be loaded. Please reload before signing.</p>;
  return (
    <article className="tech-agreement bg-card text-card-foreground rounded-lg border border-border p-5 sm:p-8 space-y-5 text-sm leading-relaxed print:border-0 print:p-0">
      <header className="text-center space-y-2">
        <p className="text-xs uppercase text-muted-foreground">{snapshot.companyDba}</p>
        <h1 className="text-xl sm:text-2xl font-bold">{snapshot.title}</h1>
        <p className="text-xs text-muted-foreground">Version {snapshot.version} · Effective {new Date(a.effective_date + 'T12:00:00').toLocaleDateString('en-US')}</p>
      </header>
      <p>This Agreement is between <strong>{snapshot.companyLegal}</strong>, operating {snapshot.companyDba} ("Company"), and <strong>{a.tech_name || '________________'}</strong> ("Technician").</p>
      <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
        <div className="min-w-0"><dt className="text-muted-foreground">Technician phone</dt><dd className="break-words">{a.tech_phone || '—'}</dd></div>
        <div className="min-w-0"><dt className="text-muted-foreground">Technician email</dt><dd className="break-all">{a.tech_email || '—'}</dd></div>
        <div className="min-w-0 sm:col-span-2"><dt className="text-muted-foreground">Technician address</dt><dd className="break-words">{a.tech_address || '—'}</dd></div>
        {snapshot.version === 1 && <div><dt className="text-muted-foreground">Cash App</dt><dd>{a.cashapp_handle || '—'}</dd></div>}
      </dl>
      {snapshot.version >= 2 && (
        <section className="agreement-payment border-y border-border py-4 space-y-3">
          <h2 className="font-semibold text-base">Agreed Weekly Payment Schedule</h2>
          <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div><dt className="text-muted-foreground">Flat-rate compensation</dt><dd className="font-semibold">${Number(a.hourly_rate).toFixed(2)} per assigned-job approved labor hour</dd></div>
            <div><dt className="text-muted-foreground">Payment method</dt><dd>{a.payment_method || 'Not yet agreed'}</dd></div>
            <div className="min-w-0"><dt className="text-muted-foreground">Recipient handle</dt><dd className="break-all">{a.payment_handle || 'Not yet agreed'}</dd></div>
            <div><dt className="text-muted-foreground">Weekly payment day</dt><dd>{a.payment_day || 'Not yet agreed'}</dd></div>
            <div className="sm:col-span-2 min-w-0"><dt className="text-muted-foreground">Covered work period</dt><dd className="break-words">{a.pay_period || 'Not yet agreed'}</dd></div>
          </dl>
          <p className="font-semibold">No payment holds, reserves or unilateral deductions. Earned pay is not dependent on customer payment or completed paperwork.</p>
        </section>
      )}
      {snapshot.sections.map(s => (
        <section key={s.title} className="space-y-2">
          <h2 className="font-semibold text-base">{s.title}</h2>
          {s.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
          {s.initialKey && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="text-xs text-muted-foreground">Technician initials — {snapshot.initialLabels[s.initialKey]}:</span>
              {initialsSlot ? initialsSlot(s.initialKey) : <span className="font-semibold border-b border-foreground min-w-12 px-2">{a.tech_initials?.[s.initialKey] || '\u00a0'}</span>}
            </div>
          )}
        </section>
      ))}
      <section className="agreement-signatures grid sm:grid-cols-2 gap-6 pt-4 border-t border-border">
        <div className="space-y-1 min-w-0">
          <p className="font-semibold">Company — {snapshot.companyLegal}</p>
          {a.company_signature ? <img src={a.company_signature} alt="Company signature" className="agreement-signature h-20 max-w-full object-contain rounded" /> : <div className="h-20 border-b border-foreground" />}
          <p className="text-xs break-words">{a.company_signer_name || 'Authorized signer, name and title'}</p>
          <p className="text-xs text-muted-foreground">{fmt(a.company_signed_at) || 'Not yet signed'}</p>
        </div>
        <div className="space-y-1 min-w-0">
          <p className="font-semibold">Technician</p>
          {a.tech_signature ? <img src={a.tech_signature} alt="Technician signature" className="agreement-signature h-20 max-w-full object-contain rounded" /> : <div className="h-20 border-b border-foreground" />}
          <p className="text-xs break-words">{a.tech_signed_name || a.tech_name}</p>
          <p className="text-xs text-muted-foreground">{fmt(a.tech_signed_at) || 'Not yet signed'}</p>
        </div>
      </section>
    </article>
  );
}
