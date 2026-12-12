import { expect, test } from 'bun:test';
import { technicianInvitationLink, technicianInvitationPath, technicianAgreementDestination } from '../src/lib/technicianInvitation';
const token = 'a'.repeat(64);
test('invitations point to public Garage Ace technician signup, never preview', () => {
 expect(technicianInvitationLink(token)).toBe(`https://mikesmautorepair.com/tech/join/${token}`);
});
test('invalid invitation tokens cannot create a signup destination', () => {
 for (const value of ['', 'technician', '../admin', 'a'.repeat(63), 'g'.repeat(64)]) expect(technicianInvitationPath(value)).toBeNull();
});
test('redeemed invite opens the exact agreement with technician return', () => {
 expect(technicianAgreementDestination('specific-contract')).toBe('/tech-agreement/specific-contract?return=%2Ftech');
});
