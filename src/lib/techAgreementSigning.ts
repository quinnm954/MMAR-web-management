// Must match public.technician_agreement_signing_terms. Every field is part of what the signer reviews.
export const SIGNING_TERM_KEYS = [
  'agreement_snapshot', 'agreement_version', 'tech_name', 'tech_phone', 'tech_email', 'tech_address',
  'hourly_rate', 'effective_date', 'cashapp_handle', 'payment_method', 'payment_handle', 'payment_day', 'pay_period',
] as const;
export function agreementSigningTerms(a: object): Record<string, unknown> {
  const record = a as Record<string, unknown>;
  return Object.fromEntries(SIGNING_TERM_KEYS.map(key => [key, record[key] ?? null]));
}
