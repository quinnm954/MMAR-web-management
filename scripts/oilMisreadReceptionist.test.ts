import { afterAll, expect, test, mock } from 'bun:test';

// Module mocks are global in Bun: keep the real modules and put them back so other test files are unaffected.
const realBookingBot = { ...(await import('../supabase/functions/_shared/booking-bot.ts')) };
afterAll(() => { mock.module('../supabase/functions/_shared/booking-bot.ts', () => realBookingBot); });
import { isOilChange, OIL_CHANGE_MEMBERSHIP_REPLY } from '../supabase/functions/_shared/oil-change-eligibility.ts';

const replies: string[] = [];
mock.module('../supabase/functions/_shared/booking-bot.ts', () => ({
  digits: (p: string) => p.replace(/\D/g, '').slice(-10),
  sendSms: async (_sb: unknown, _to: string, body: string) => { replies.push(body); return true; },
  openSlots: async () => [{ date: '2099-01-05', slots: [600] }],
  isSlotOpen: async () => true,
  hhmm: (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`,
  label12: () => '10:00 AM',
  friendlyDate: () => 'Monday, Jan 5th',
}));
mock.module('../supabase/functions/_shared/missed-call.ts', () => ({ smsAllowed: async () => true }));

const at = (minsAgo: number) => new Date(Date.now() - minsAgo * 60_000).toISOString();
const msg = (direction: string, body: string, minsAgo: number) => ({ direction, body, status: direction === 'inbound' ? 'received' : 'ai', created_at: at(minsAgo) });

async function run(text: string, older: any[], aiAnswer: unknown) {
  const { handleReceptionistText } = await import('../supabase/functions/_shared/sms-receptionist');
  const writes: any[] = [];
  const notices: string[] = [];
  const aiInputs: string[] = [];
  const records: Record<string, any> = {
    phone_settings: { ai_sms_enabled: true }, profiles: [], employees: [], service_regions: [], user_service_regions: [],
    sms_messages: [msg('inbound', text, 0), ...older], booking_requests: [],
  };
  const sb = {
    from(table: string) {
      const query: any = { then(resolve: any) { return Promise.resolve({ data: records[table], error: null }).then(resolve); } };
      for (const method of ['select', 'eq', 'not', 'order', 'limit', 'maybeSingle', 'gte', 'in', 'is', 'ilike', 'neq', 'or']) query[method] = () => query;
      query.insert = (payload: any) => { writes.push({ table, payload }); return query; };
      query.update = (payload: any) => { writes.push({ table, payload }); return query; };
      return query;
    },
    async rpc(name: string, payload: any) { if (name === '_notify_staff_customer_action') notices.push(payload._title); return { data: null, error: null }; },
  };
  const originalFetch = globalThis.fetch;
  const originalDeno = (globalThis as any).Deno;
  (globalThis as any).Deno = { env: { get: () => 'unit-test-only' } };
  globalThis.fetch = mock(async (_url: unknown, init: any) => { aiInputs.push(String(init?.body || '')); return new Response(JSON.stringify({ output_text: JSON.stringify(aiAnswer) })); }) as unknown as typeof fetch;
  const before = replies.length;
  try { await handleReceptionistText(sb, '+15593618704', text, 'thread-kyle'); }
  finally { globalThis.fetch = originalFetch; (globalThis as any).Deno = originalDeno; }
  return { sent: replies.slice(before), writes, notices, aiInputs };
}

const kyleHistory = [
  msg('outbound', 'The next opening is Monday at 10:00 AM — would that work?', 2),
  msg('outbound', OIL_CHANGE_MEMBERSHIP_REPLY, 7000),
  msg('inbound', 'Car shakes at idle once warm, codes P0171 and P0420. I want a diagnosis. No oil change needed.', 7001),
];

test('a diagnostic request is never answered with the oil-change reply, and the misread is flagged', async () => {
  const r = await run('Yes that works and would you be coming to me?', kyleHistory, {
    reply: 'Yes, we come to you.', slot: { date: '2099-01-05', time: '10:00', accepted: true },
    booking: { description: 'Customer asked about an oil change subscription; rough idle diagnosis' },
  });
  expect(r.sent).toHaveLength(1);
  expect(r.sent[0]).not.toContain('Oil changes are only available');
  expect(r.notices).toContain('Check texter: possible oil-change misread');
  expect(r.aiInputs.join(' ')).not.toContain('Oil changes are only available');
  const saved = r.writes.find(w => w.table === 'booking_requests');
  expect(saved.payload.requested_time_window).toBe('10:00 AM');
  expect(isOilChange(saved.payload.description)).toBe(false);
});

test('a real oil-change request from a non-subscriber still gets the subscriber-only reply and alerts staff', async () => {
  const r = await run('Can I get an oil change tomorrow?', [], { reply: 'Sure', booking: null });
  expect(r.sent).toEqual([OIL_CHANGE_MEMBERSHIP_REPLY]);
  expect(r.notices).toContain('Oil change — subscription required');
  expect(r.aiInputs).toHaveLength(0);
  expect(r.writes).toHaveLength(0);
});

test('an AI summary cannot hide an oil change the customer asked for in their own words', async () => {
  const r = await run('Tomorrow at 10 works', [msg('outbound', 'What day works?', 1), msg('inbound', 'Need my oil serviced on my Camry', 2)], {
    reply: 'Great', slot: { date: '2099-01-05', time: '10:00', accepted: true }, booking: { description: 'Oil change for Camry' },
  });
  expect(r.sent).toEqual([OIL_CHANGE_MEMBERSHIP_REPLY]);
  expect(r.writes).toHaveLength(0);
});

test('the oil-change reply never repeats in a conversation; staff are alerted instead', async () => {
  const r = await run('oil change please', [msg('outbound', OIL_CHANGE_MEMBERSHIP_REPLY, 1), msg('inbound', 'I want an oil change', 2)], { reply: '', booking: null });
  expect(r.sent).toHaveLength(1);
  expect(r.sent[0]).not.toContain('Oil changes are only available');
  expect(r.notices).toContain('Check texter: oil-change reply repeating');
});
