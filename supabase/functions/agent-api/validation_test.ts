import { generateKey, hashKey, seattleDay, walkSchema, keyNameSchema } from './validation.ts';
function assert(value: unknown) { if (!value) throw new Error('Assertion failed'); }
const now = new Date('2026-12-24T05:24:00Z');
Deno.test('All four mutually exclusive weather types and optional outcomes', () => {
  for (const weather of ['sun','cloudy','rain','snow']) assert(walkSchema(now).safeParse({ weather, peed: true, pooped: true }).success);
  assert(!walkSchema(now).safeParse({ weather: ['rain','snow'] }).success);
  assert(!walkSchema(now).safeParse({ weather: 'fog' }).success);
});
Deno.test('Seattle today rather than UTC today, with date-only backdating', () => {
  assert(seattleDay(now) === '2026-12-23');
  assert(walkSchema(now).safeParse({ weather: 'sun', date: '2026-12-23' }).success);
  assert(!walkSchema(now).safeParse({ weather: 'sun', date: '2026-12-24' }).success);
  assert(walkSchema(now).safeParse({ weather: 'sun' }).success);
});
Deno.test('Reject invalid calendar days and accept leap day', () => {
  assert(!walkSchema(now).safeParse({ weather: 'sun', date: '2026-02-29' }).success);
  assert(!walkSchema(now).safeParse({ weather: 'sun', date: '2026-04-31' }).success);
  assert(walkSchema(now).safeParse({ weather: 'sun', date: '2024-02-29' }).success);
});
Deno.test('Notes max length, wrong field types and ownership injection', () => {
  assert(walkSchema(now).safeParse({ weather: 'sun', notes: 'a'.repeat(1000) }).success);
  assert(!walkSchema(now).safeParse({ weather: 'sun', notes: 'a'.repeat(1001) }).success);
  assert(!walkSchema(now).safeParse({ weather: 'sun', peed: 'true' }).success);
  assert(!walkSchema(now).safeParse({ weather: 'sun', user_id: 'other' }).success);
});
Deno.test('Accident is an optional Boolean that defaults to off', () => {
  const plain = walkSchema(now).safeParse({ weather: 'sun' });
  assert(plain.success && plain.data.accident === false);
  const flagged = walkSchema(now).safeParse({ weather: 'sun', pooped: true, accident: true });
  assert(flagged.success && flagged.data.accident === true);
  for (const bad of ['true', 1, null]) assert(!walkSchema(now).safeParse({ weather: 'sun', accident: bad }).success);
});
Deno.test('Named keys are nonempty and hashes do not reveal full keys', async () => {
  assert(!keyNameSchema.safeParse({ name: ' ' }).success);
  const a = generateKey(), b = generateKey();
  assert(a !== b && /^llw_[a-f0-9]{64}$/.test(a));
  assert((await hashKey(a)).length === 64 && await hashKey(a) !== a);
});
