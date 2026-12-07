import { expect, test, setSystemTime } from 'bun:test';
import { receptionistSlots, receptionistFromDate, defaultStartMinute, requestsMorning } from '../supabase/functions/_shared/receptionist-times';
import { buildOpener, openSlots, isSlotOpen } from '../supabase/functions/_shared/booking-bot';

const times = [{ date: '2026-10-30', slots: [600, 630, 690, 720, 750, 1020, 1050] }];
test('a request received on Sunday can offer Monday service', async () => {
  setSystemTime(new Date('2026-12-06T15:00:00Z'));
  try {
    const sb = { from() {
      const query: any = { then(resolve: any) { return Promise.resolve({ data: [], error: null }).then(resolve); } };
      for (const method of ['select', 'gte', 'lte', 'not', 'lt', 'gt']) query[method] = () => query;
      return query;
    } };
    const days = receptionistSlots(await openSlots(sb, '2026-12-06', 2));
    expect(days[0]).toEqual({ date: '2026-12-06', slots: [] });
    expect(days[1].date).toBe('2026-12-07');
    expect(days[1].slots).toContain(600);
    expect(await isSlotOpen(sb, '2026-12-07', '10:00')).toBe(true);
  } finally {
    setSystemTime();
  }
});
test('Sundays never have receptionist offers, even with a morning request', () => {
  for (const date of ['2026-12-13', '2027-03-14', '2027-11-07', '2028-01-02']) {
    expect(receptionistSlots([{ date, slots: [600, 720, 1020] }])[0].slots).toEqual([]);
    expect(receptionistSlots([{ date, slots: [600, 720, 1020] }], true)[0].slots).toEqual([]);
  }
  expect(receptionistSlots([{ date: '2026-12-14', slots: [600, 720, 1020] }])[0].slots).toEqual([600, 720, 1020]);
});
test('Sunday slot validation rejects before any calendar access', async () => {
  const sb = { from() { throw new Error('Sunday should not query the calendar'); } };
  expect(await isSlotOpen(sb, '2026-12-13', '10:00')).toBe(false);
  expect(await isSlotOpen(sb, '2026-12-13', '17:00')).toBe(false);
});
test('an empty calendar still provides no Sunday slots, while Monday stays open', async () => {
  const sb = { from() {
    const query: any = { then(resolve: any) { return Promise.resolve({ data: [], error: null }).then(resolve); } };
    for (const method of ['select', 'gte', 'lte', 'not', 'lt', 'gt']) query[method] = () => query;
    return query;
  } };
  const days = await openSlots(sb, '2099-12-13', 2);
  expect(days[0]).toEqual({ date: '2099-12-13', slots: [] });
  expect(days[1].date).toBe('2099-12-14');
  expect(days[1].slots).toContain(600);
});
test('dates before Monday Nov 2 have no receptionist offers', () => {
  expect(receptionistSlots(times)[0].slots).toEqual([]);
});
test('explicit morning request enables morning times', () => {
  expect(receptionistSlots([{ ...times[0], date: '2026-11-02' }], requestsMorning('Can you come at 10 AM?'))[0].slots).toEqual([600, 630, 690, 720, 750, 1020]);
});
test('tomorrow in Spanish is not a morning request', () => {
  expect(requestsMorning('¿Puedes venir mañana?')).toBe(false);
  expect(requestsMorning('¿Puedes venir por la mañana?')).toBe(true);
});
test('filter never restores unavailable or blocked times', () => {
  expect(receptionistSlots([{ date: '2026-10-30', slots: [] }], true)[0].slots).toEqual([]);
});
test('booking opener selects earliest reopening morning', () => {
  expect(buildOpener({}, [{ ...times[0], date: '2026-11-02' }])).toContain('10:00 AM');
});
test('unavailable calendar reads never produce open offers', async () => {
  const sb = { from() {
    const query: any = { then(resolve: any) { return Promise.resolve({ data: null, error: { message: 'unavailable' } }).then(resolve); } };
    for (const method of ['select', 'gte', 'lte', 'not']) query[method] = () => query;
    return query;
  } };
  await expect(openSlots(sb, '2026-10-30', 1)).rejects.toThrow('Could not check appointments');
});

test('from Monday Nov 2 2026 the default window starts at 10 AM', () => {
  expect(receptionistSlots([{ date: '2026-11-02', slots: [570, 600, 720, 1050] }])[0].slots).toEqual([600, 720]);
});
test('an explicit morning request cannot bypass the reopening date', () => {
  expect(receptionistSlots(times, true)[0].slots).toEqual([]);
});
test('availability searches start Monday even when Friday is requested', () => {
  expect(receptionistFromDate('2026-10-30')).toBe('2026-11-02');
  expect(receptionistFromDate(null)).toBe('2026-11-02');
});
test('reopening floor is fixed rather than rolling every week', () => {
  expect(receptionistFromDate('2026-11-04')).toBe('2026-11-04');
});
test('historical afternoon preference remains separate from reopening', () => {
  expect(defaultStartMinute('2026-10-30')).toBe(720);
});
