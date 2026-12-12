export const TECHNICIAN_INVITATION_ORIGIN = 'https://mikesmautorepair.com';
export function technicianInvitationPath(token: string): string | null {
  return /^[a-f0-9]{64}$/.test(token) ? `/tech/join/${token}` : null;
}
export function technicianInvitationLink(token: string): string | null {
  const path = technicianInvitationPath(token);
  return path ? `${TECHNICIAN_INVITATION_ORIGIN}${path}` : null;
}
export function technicianAgreementDestination(token: string): string {
  return `/tech-agreement/${encodeURIComponent(token)}?return=${encodeURIComponent('/tech')}`;
}
