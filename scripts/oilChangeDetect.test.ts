import { test, expect } from 'bun:test';
import { isOilChange } from '../supabase/functions/_shared/oil-change-eligibility.ts';
test('oil & filter change is subscriber-only oil change', () => {
  for (const t of ['Oil & Filter Change', 'oil and filter change', 'oil + filter', 'change my oil', 'oil change']) expect(isOilChange(t)).toBe(true);
});
test('oil leak is not an oil change', () => { expect(isOilChange('oil leak')).toBe(false); });
test('declining an oil change is not an oil-change request', () => {
  for (const t of ['No oil change needed.', 'I do not need an oil change', "Looking for a diagnosis, don't need an oil change", 'no necesito cambio de aceite']) expect(isOilChange(t)).toBe(false);
});
test('an oil change after a separate refusal still counts', () => {
  expect(isOilChange('No, I want an oil change')).toBe(true);
  expect(isOilChange('Not a diagnosis. Oil change please')).toBe(true);
});
