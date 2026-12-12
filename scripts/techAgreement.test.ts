import { describe, expect, test } from 'bun:test';
import { buildAgreementSnapshot, CONTRACTOR_RATE, materialAgreementLocked, paymentScheduleComplete, readAgreementSnapshot } from '../src/lib/techAgreement';
import { agreementSigningTerms } from '../src/lib/techAgreementSigning';
import agreementV2 from '../src/lib/techAgreementV2.json';

const schedule = { agreement_version: 2, payment_method: 'Venmo', payment_handle: '@contractor', payment_day: 'Friday', pay_period: 'Monday through Sunday of the preceding week' };
describe('contractor agreement rules', () => {
  test('new agreements use $50 flat-rate assigned-job labor hours, not clock time or invoice amounts', () => {
    const policy = buildAgreementSnapshot().compensation;
    expect(CONTRACTOR_RATE).toBe(50);
    expect(policy?.rate).toBe(50);
    expect(policy?.basis).toBe('assigned_job_approved_labor_hours');
    expect(buildAgreementSnapshot(2,40).compensation?.rate).toBe(50);
  });
  test('payment is weekly', () => expect(buildAgreementSnapshot().compensation?.frequency).toBe('weekly'));
  test('only Cash App and Venmo are accepted', () => {
    expect(buildAgreementSnapshot().compensation?.methods).toEqual(['Cash App','Venmo']);
    expect(paymentScheduleComplete({ ...schedule, payment_method: 'Cash App' })).toBe(true);
    expect(paymentScheduleComplete(schedule)).toBe(true);
    expect(paymentScheduleComplete({ ...schedule, payment_method: 'Cash' })).toBe(false);
  });
  test('there are no payment holds or reserves', () => expect(buildAgreementSnapshot().compensation?.withholdingAllowed).toBe(false));
  test('customer collection is not required to release pay', () => expect(buildAgreementSnapshot().compensation?.customerPaymentRequired).toBe(false));
  test('paperwork cannot hold earned pay', () => expect(buildAgreementSnapshot().compensation?.paperworkPaymentHoldAllowed).toBe(false));
  test('unilateral deductions cannot reduce earned pay', () => expect(buildAgreementSnapshot().compensation?.unilateralDeductionsAllowed).toBe(false));
  test('a weekly schedule is complete only after each payment detail is agreed', () => {
    expect(paymentScheduleComplete(schedule)).toBe(true);
    for (const key of ['payment_method','payment_handle','payment_day','pay_period']) {
      expect(paymentScheduleComplete({ ...schedule, [key]: '' })).toBe(false);
    }
    expect(paymentScheduleComplete({ ...schedule, payment_day: 'Whenever' })).toBe(false);
    expect(paymentScheduleComplete({ ...schedule, payment_handle: '  ' })).toBe(false);
  });
  test('legacy versions keep their original rate and do not acquire a new payment policy', () => {
    const legacy = buildAgreementSnapshot(1,45);
    expect(legacy.version).toBe(1);
    expect(legacy.compensation).toBeUndefined();
    expect(paymentScheduleComplete({ agreement_version: 1 })).toBe(true);
    const legacyAgain = readAgreementSnapshot(JSON.parse(JSON.stringify(legacy)));
    expect(legacyAgain).toEqual(legacy);
    expect(buildAgreementSnapshot().version).toBe(3);
  });
  test('either signature locks material terms; unsigned drafts remain editable', () => {
    expect(materialAgreementLocked({})).toBe(false);
    expect(materialAgreementLocked({ tech_signed_at: '2026-12-12T15:00:00Z' })).toBe(true);
    expect(materialAgreementLocked({ company_signed_at: '2026-12-12T15:00:00Z' })).toBe(true);
  });
  test('signing binds the reviewed payment schedule, rate, identity and exact saved text', () => {
    const original = { ...schedule, agreement_version: 2, agreement_snapshot: buildAgreementSnapshot(), tech_name: 'Test Technician', hourly_rate: 50, effective_date: '2026-12-12' };
    const terms = agreementSigningTerms(original);
    expect(terms.hourly_rate).toBe(50);
    expect(terms.tech_phone).toBeNull();
    for (const change of [{ payment_day: 'Monday' }, { hourly_rate: 40 }, { tech_name: 'Someone Else' }, { agreement_snapshot: buildAgreementSnapshot(1,40) }]) {
      expect(agreementSigningTerms({ ...original, ...change })).not.toEqual(terms);
    }
    expect(agreementSigningTerms({ ...original, company_signature: 'added-later' })).toEqual(terms);
  });
  test('malformed saved terms fail closed', () => {
    expect(readAgreementSnapshot({ version: 2, sections: [] })).toBeNull();
    expect(readAgreementSnapshot({ ...buildAgreementSnapshot(), sections: [{ title: 'Broken', paragraphs: [3] }] })).toBeNull();
    expect(readAgreementSnapshot(buildAgreementSnapshot())).not.toBeNull();
  });
  test('version two remains exactly preserved and is independent of new snapshots', () => {
    expect(buildAgreementSnapshot(2)).toEqual(agreementV2);
    const edited = buildAgreementSnapshot(2);
    edited.sections.length = 0;
    expect(buildAgreementSnapshot(2)).toEqual(agreementV2);
    expect(buildAgreementSnapshot(2).customerProtection).toBeUndefined();
  });
  test('customer restrictions cover direct and indirect conduct through owned and assisted businesses', () => {
    const rule = buildAgreementSnapshot().customerProtection;
    expect(rule?.directAndIndirect).toBe(true);
    expect(rule?.coveredBusinessRelationships).toEqual(['owns', 'operates', 'controls', 'manages', 'works_for', 'assists']);
    expect(rule?.intermediariesCovered).toBe(true);
  });
  test('customer protection remains limited to protected customers for twelve months', () => {
    const rule = buildAgreementSnapshot().customerProtection;
    expect(rule?.postTerminationMonths).toBe(12);
    expect(rule?.protectedCustomersOnly).toBe(true);
  });
  test('unrelated independent work and all existing exceptions remain allowed', () => {
    const rule = buildAgreementSnapshot().customerProtection;
    expect(rule?.unrelatedIndependentWorkAllowed).toBe(true);
    expect(rule?.exceptions).toEqual(['documented_pre_existing_relationships', 'untargeted_general_advertising', 'genuinely_unsolicited_contact_without_prohibited_conduct']);
  });
  test('the technician is personally bound but a separate LLC is not automatically a party', () => {
    const rule = buildAgreementSnapshot().customerProtection;
    expect(rule?.technicianPersonallyBound).toBe(true);
    expect(rule?.separateEntityAutomaticallyBound).toBe(false);
  });
  test('unsupported contract versions fail instead of substituting new wording', () => {
    expect(() => buildAgreementSnapshot(4)).toThrow('Unsupported agreement version');
  });
});
