import { expect, test } from 'bun:test';
import { PARTS_RULE, PARTS_NOTE } from '../supabase/functions/_shared/labor-only.ts';

test('receptionist never offers to supply parts', () => {
  expect(PARTS_RULE).toContain('do NOT supply');
  expect(PARTS_RULE).toContain('customer buys the parts');
  expect(PARTS_RULE).not.toMatch(/we('ll| will) source|we can get them/i);
});

test('labor quotes tell the customer to have parts on hand', () => {
  expect(PARTS_NOTE).toContain('labor only');
  expect(PARTS_NOTE).toContain('have the parts on hand');
});
