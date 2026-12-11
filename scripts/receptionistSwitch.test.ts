import { expect, test } from 'bun:test';
import { DEFAULT_OFF_MESSAGE, textReceptionistOn, unansweredGreeting } from '../supabase/functions/_shared/receptionist-switch.ts';
import { handleBotReply, startBot } from '../supabase/functions/_shared/booking-bot.ts';
import { receptionistFlags, receptionistOn } from '../src/lib/receptionistSwitch';

// Fake database: phone_settings returns the given row; every other table access is recorded.
function fakeDb(settings: unknown, error: unknown = null) {
  const touched: string[] = [];
  const sb = {
    from(table: string) {
      touched.push(table);
      const q: any = new Proxy({}, { get: (_t, k) => k === 'maybeSingle' ? async () => ({ data: table === 'phone_settings' ? settings : null, error }) : k === 'then' ? undefined : () => q });
      return q;
    },
  };
  return { sb, touched };
}

test('receptionist off: unanswered callers hear the "under a car, send a text" message', () => {
  const said = unansweredGreeting({ ai_enabled: false, voicemail_greeting: 'Leave a message.', receptionist_off_message: null });
  expect(said).toBe(DEFAULT_OFF_MESSAGE);
  expect(said).toContain('Mike is probably under a car');
  expect(said).toContain('send a text');
  expect(said).toContain('vehicle info');
  expect(said).toContain('call you back as soon as possible');
});

test('receptionist off: the owner\'s edited message is used', () => {
  expect(unansweredGreeting({ ai_enabled: false, receptionist_off_message: 'Text me your car and problem.' })).toBe('Text me your car and problem.');
});

test('receptionist on: the normal voicemail greeting is unchanged', () => {
  expect(unansweredGreeting({ ai_enabled: true, voicemail_greeting: 'Leave a message.', receptionist_off_message: 'Text me.' })).toBe('Leave a message.');
});

test('texts: off only when the owner switched it off or the setting cannot be read', async () => {
  expect(await textReceptionistOn(fakeDb({ ai_sms_enabled: false }).sb)).toBe(false);
  expect(await textReceptionistOn(fakeDb({ ai_sms_enabled: true }).sb)).toBe(true);
  expect(await textReceptionistOn(fakeDb(null, { message: 'down' }).sb)).toBe(false);
});

test('receptionist off: a reply to a booking conversation gets no automated answer', async () => {
  const { sb, touched } = fakeDb({ ai_sms_enabled: false });
  expect(await handleBotReply(sb, '+18135550100', 'Tuesday works')).toBe(false);
  expect(touched).toEqual(['phone_settings']);
});

test('receptionist off: a new website request gets no automated opening text', async () => {
  const { sb, touched } = fakeDb({ ai_sms_enabled: false });
  expect(await startBot(sb, '00000000-0000-0000-0000-000000000001')).toEqual({ skipped: true, receptionistOff: true });
  expect(touched).toEqual(['phone_settings']);
});

test('one switch sets calls and texts together', () => {
  expect(receptionistFlags(false)).toEqual({ ai_enabled: false, ai_sms_enabled: false });
  expect(receptionistFlags(true)).toEqual({ ai_enabled: true, ai_sms_enabled: true });
  expect(receptionistOn({ ai_enabled: true, ai_sms_enabled: true })).toBe(true);
  expect(receptionistOn({ ai_enabled: true, ai_sms_enabled: false })).toBe(false);
  expect(receptionistOn({ ai_enabled: false, ai_sms_enabled: true })).toBe(false);
});
