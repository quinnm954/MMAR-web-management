import { expect, test } from 'bun:test';
import { autoTextsPaused, textReceptionistOn } from '../supabase/functions/_shared/receptionist-switch.ts';

const db = (data: unknown, error: unknown = null) => ({ from: () => { const q: any = new Proxy({}, { get: (_t, k) => k === 'maybeSingle' ? async () => ({ data, error }) : k === 'then' ? undefined : () => q }); return q; } });

test('paused: no automatic text may go out', async () => {
  expect(await autoTextsPaused(db({ auto_texts_paused: true }))).toBe(true);
});
test('unpaused only when the setting says so', async () => {
  expect(await autoTextsPaused(db({ auto_texts_paused: false }))).toBe(false);
});
test('unreadable or missing setting counts as paused', async () => {
  expect(await autoTextsPaused(db(null, { message: 'down' }))).toBe(true);
  expect(await autoTextsPaused(db(null))).toBe(true);
});
test('the pause silences the text receptionist even when it is switched on', async () => {
  expect(await textReceptionistOn(db({ ai_sms_enabled: true, auto_texts_paused: true }))).toBe(false);
  expect(await textReceptionistOn(db({ ai_sms_enabled: true, auto_texts_paused: false }))).toBe(true);
});
