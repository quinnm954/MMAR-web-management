// Client-side rules for the AI Master Mechanic drawer. Prompts and context stay on the server.
export type MechanicMode = 'technician' | 'admin';

export const MODE_LABELS: Record<MechanicMode, string> = {
  technician: 'Technician Mode',
  admin: 'Admin / Service Writer Mode',
};

export const MODE_CHIPS: Record<MechanicMode, string[]> = {
  technician: [
    'Diagnostic test plan for these codes',
    'Common failure points on this engine',
    'Verify before replacing part',
  ],
  admin: [
    'Translate repair for customer approval',
    'Pre-dispatch triage questions',
    'Check fleet PM items due',
  ],
};

const OFFICE_ROLES = ['owner', 'admin', 'manager', 'service_advisor'];
const STAFF_ROLES = [...OFFICE_ROLES, 'technician', 'parts'];

/** Office roles start in Admin mode; technician-only (and other shop-floor) accounts start in Technician mode. */
export function defaultMechanicMode(roles: readonly string[]): MechanicMode {
  return roles.some((r) => OFFICE_ROLES.includes(r)) ? 'admin' : 'technician';
}

/** Customers never get the assistant. */
export function canUseMechanic(roles: readonly string[]): boolean {
  return roles.some((r) => STAFF_ROLES.includes(r));
}

/** Splits typed codes ("p0301, P0420 p0171") into clean upper-case codes without duplicates. */
export function parseFaultCodes(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/[\s,;]+/)) {
    const c = raw.trim().toUpperCase();
    if (/^[A-Z0-9][A-Z0-9-]{2,11}$/.test(c) && !out.includes(c)) out.push(c);
  }
  return out.slice(0, 30);
}
