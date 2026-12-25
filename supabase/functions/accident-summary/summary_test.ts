import { countAccidents, inSeattleMonth, monthWindow, patternsSchema, recordLines, requestSchema, summaryState, type ActivityRow } from './summary.ts';
function assert(value: unknown) { if (!value) throw new Error('Assertion failed'); }
const row = (logged_at: string, extra: Partial<ActivityRow> = {}): ActivityRow => ({ activity_type: 'poop', weather: 'rain', logged_at, accident: false, notes: null, ...extra });

Deno.test('Only a real YYYY-MM month is accepted', () => {
  assert(requestSchema.safeParse({ month: '2026-12' }).success);
  for (const bad of [{ month: '2026-13' }, { month: '2026-1' }, { month: 'December' }, {}, { month: '2026-12', user_id: 'x' }]) assert(!requestSchema.safeParse(bad).success);
});

Deno.test('No accidents and one or two accidents never reach the AI; three do', () => {
  assert(summaryState(0) === 'none');
  assert(summaryState(1) === 'too_few');
  assert(summaryState(2) === 'too_few');
  assert(summaryState(3) === 'ready');
});

Deno.test('Records are counted in their Seattle month, not the UTC month', () => {
  const rows = [
    row('2027-01-01T05:00:00Z', { accident: true }), // Dec 31 evening in Seattle
    row('2026-12-01T05:00:00Z', { accident: true }), // Nov 30 evening in Seattle
    row('2026-12-15T20:00:00Z', { accident: true }),
    row('2026-12-16T20:00:00Z'),
    row('2026-12-17T20:00:00Z', { accident: null }),
  ];
  const { from, to } = monthWindow('2026-12');
  assert(rows.every(r => r.logged_at >= from && r.logged_at < to));
  const december = inSeattleMonth(rows, '2026-12');
  assert(december.length === 4);
  assert(countAccidents(december) === 2);
});

Deno.test('Record lines carry weekday, Seattle time, accident mark and the note', () => {
  const lines = recordLines([row('2026-12-15T20:00:00Z', { accident: true, notes: ' Left alone 6 hours ' }), row('2026-12-14T20:00:00Z', { activity_type: 'walk' })]);
  const [first, second] = lines.split('\n');
  assert(first === '2026-12-14 Mon 12:00 | walk | weather: rain | normal');
  assert(second === '2026-12-15 Tue 12:00 | poop | weather: rain | INDOOR ACCIDENT | note: "Left alone 6 hours"');
});

Deno.test('An AI reply without patterns or explanations is rejected', () => {
  assert(patternsSchema.safeParse({ patterns: [{ title: 'Rainy days', explanation: '3 of 4 accidents were on rainy days.' }] }).success);
  assert(!patternsSchema.safeParse({ patterns: [] }).success);
  assert(!patternsSchema.safeParse({ patterns: [{ title: 'Rainy days', explanation: ' ' }] }).success);
});
