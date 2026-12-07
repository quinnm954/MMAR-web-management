import { expect, test } from 'bun:test';
import { extractFaultCodes, withCustomerCodes, FAULT_CODE_RULE } from '../supabase/functions/_shared/fault-codes.ts';
import { missingReceptionistDetails } from '../supabase/functions/_shared/receptionist-intake.ts';

test('codes a customer gives are picked up', () => {
  expect(extractFaultCodes('check engine light, scanner says p0420 and P-0301. also u0100')).toEqual(['P0420', 'P0301', 'U0100']);
});

test('vehicle and engine names are not fault codes', () => {
  expect(extractFaultCodes('1998 Chevy C1500, Mazda B2200, Integra B18C1 will not start')).toEqual([]);
});

test('fault codes are never required for intake', () => {
  const missing = missingReceptionistDetails({ customer_name: 'Kyle', service_address: '12 Oak St, Fort Myers 33901', vehicle_info: '2014 Ford Focus', description: 'check engine light' });
  expect(missing).toEqual([]);
  expect(FAULT_CODE_RULE).toContain('never ask');
});

test("codes from the customer's texts are kept when the summary drops them", () => {
  expect(withCustomerCodes('Check engine light on', 'my scanner shows P0171')).toBe('Check engine light on\nFault codes from customer: P0171');
  expect(withCustomerCodes('Code P0171 lean', 'my scanner shows p0171')).toBe('Code P0171 lean');
});
