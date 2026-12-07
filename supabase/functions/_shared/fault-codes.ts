// Mirrors the database's extract_fault_codes(): OBD-II codes, minus vehicle and engine names that look like codes.
const LOOKALIKE = /^(C[123]500|B2[0235]00|B2600|B3000|B(16|17|18|20)[ABCZ][0-9])$/;

export function extractFaultCodes(text: string | null | undefined): string[] {
  const found = [...String(text || '').toUpperCase().matchAll(/\b([PBCU])-?([0-3][0-9A-F]{3})\b/g)].map((m) => m[1] + m[2]);
  return [...new Set(found)].filter((code) => !LOOKALIKE.test(code));
}

/** Keeps codes from the customer's own words on the saved problem description, where the database records them. */
export function withCustomerCodes(description: string | null | undefined, customerWords: string): string {
  const base = String(description || '').trim();
  const have = extractFaultCodes(base);
  const missing = extractFaultCodes(customerWords).filter((code) => !have.includes(code));
  return missing.length ? [base, `Fault codes from customer: ${missing.join(', ')}`].filter(Boolean).join('\n') : base;
}

export const FAULT_CODE_RULE = 'Fault codes are optional: never ask for them and never make them a requirement. If the customer volunteers any (e.g. P0420), copy them exactly into the problem description.';
