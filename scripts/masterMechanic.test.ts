import { describe, expect, test } from 'bun:test';
import { defaultMechanicMode, canUseMechanic, MODE_CHIPS, parseFaultCodes } from '../src/lib/masterMechanic';
import { buildJobContext, canAccessJob, SYSTEM_PROMPTS } from '../supabase/functions/_shared/master-mechanic';

describe('AI Master Mechanic rules', () => {
  test('mode defaults follow the signed-in role', () => {
    expect(defaultMechanicMode(['technician'])).toBe('technician');
    expect(defaultMechanicMode(['owner'])).toBe('admin');
    expect(defaultMechanicMode(['admin'])).toBe('admin');
    expect(defaultMechanicMode(['manager'])).toBe('admin');
    expect(defaultMechanicMode(['service_advisor'])).toBe('admin');
    expect(defaultMechanicMode(['technician', 'admin'])).toBe('admin');
  });

  test('customers cannot use the assistant', () => {
    expect(canUseMechanic(['customer'])).toBe(false);
    expect(canUseMechanic([])).toBe(false);
    expect(canUseMechanic(['technician'])).toBe(true);
  });

  test('quick-action chips match each mode', () => {
    expect(MODE_CHIPS.technician).toEqual(['Diagnostic test plan for these codes', 'Common failure points on this engine', 'Verify before replacing part']);
    expect(MODE_CHIPS.admin).toEqual(['Translate repair for customer approval', 'Pre-dispatch triage questions', 'Check fleet PM items due']);
  });

  test('only office staff or the assigned technician can open a work order', () => {
    expect(canAccessJob(['customer'], 'u1', { assigned_technician_id: 'u1' })).toBe(false);
    expect(canAccessJob(['technician'], 'u1', { assigned_technician_id: 'u2' })).toBe(false);
    expect(canAccessJob(['technician'], 'u1', { assigned_technician_id: null })).toBe(false);
    expect(canAccessJob(['technician'], 'u1', { assigned_technician_id: 'u1' })).toBe(true);
    expect(canAccessJob(['service_advisor'], 'u1', { assigned_technician_id: 'u2' })).toBe(true);
  });

  test('work-order context carries the vehicle and codes but never prices', () => {
    const ctx = buildJobContext({
      job: { repair_order_number: 'RO-1', service_type: 'Diagnosis', fault_codes: ['p0301', 'P0420', 'p0301'], invoice_total: 912.34, price: 555.55 } as never,
      vehicle: { year: 2023, make: 'Chevrolet', model: 'Traverse', engine: '3.6L V6', vin: '1GNERGKW0PJ123456' },
      maintenance: [{ label: 'Front brake pads', category: 'Brakes', status: 'urgent', price_low: 222.22, price_high: 333.33 } as never],
    });
    expect(ctx).toContain('2023 Chevrolet Traverse');
    expect(ctx).toContain('Engine: 3.6L V6');
    expect(ctx).toContain('VIN: 1GNERGKW0PJ123456');
    expect(ctx).toContain('Logged fault codes: P0301, P0420');
    expect(ctx).toContain('Front brake pads');
    for (const leaked of ['912.34', '555.55', '222.22', '333.33', '$']) expect(ctx).not.toContain(leaked);
  });

  test('technician prompt forbids invented specs and admin prompt flags safety', () => {
    expect(SYSTEM_PROMPTS.technician).toContain('Never fabricate exact factory torque specs');
    expect(SYSTEM_PROMPTS.technician).toContain('ALLDATA');
    expect(SYSTEM_PROMPTS.admin).toContain('safety-critical');
  });

  test('typed fault codes are cleaned', () => {
    expect(parseFaultCodes('p0301, P0420  p0301;u0100')).toEqual(['P0301', 'P0420', 'U0100']);
  });
});
