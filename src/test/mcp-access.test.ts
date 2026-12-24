import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { oauthReturnPath } from '@/lib/oauth-return-path';
import { walkInputShape } from '@/lib/mcp/walk-input';

describe('return path after sign-in', () => {
  it('keeps the approval screen and its request id', () => {
    expect(oauthReturnPath('/.lovable/oauth/consent?authorization_id=abc')).toBe('/.lovable/oauth/consent?authorization_id=abc');
  });
  it('falls back to the main Path for outside or malformed targets', () => {
    for (const bad of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', '/a\nb']) {
      expect(oauthReturnPath(bad)).toBe('/');
    }
  });
});

describe('log_walk input rules', () => {
  // 2026-12-24 05:00 UTC is still Dec 23 in Seattle
  const schema = z.object(walkInputShape(() => new Date('2026-12-24T05:00:00Z'))).strict();
  it('accepts each of the four weather types and nothing else', () => {
    for (const weather of ['sun', 'cloudy', 'rain', 'snow']) expect(schema.safeParse({ weather }).success).toBe(true);
    expect(schema.safeParse({ weather: 'fog' }).success).toBe(false);
    expect(schema.safeParse({}).success).toBe(false);
  });
  it('rejects future Seattle dates and accepts today', () => {
    expect(schema.safeParse({ weather: 'sun', date: '2026-12-23' }).success).toBe(true);
    expect(schema.safeParse({ weather: 'sun', date: '2026-12-24' }).success).toBe(false);
    expect(schema.safeParse({ weather: 'sun', date: '2026-02-30' }).success).toBe(false);
  });
  it('limits notes to 1,000 characters and refuses unknown fields', () => {
    expect(schema.safeParse({ weather: 'rain', notes: 'a'.repeat(1000) }).success).toBe(true);
    expect(schema.safeParse({ weather: 'rain', notes: 'a'.repeat(1001) }).success).toBe(false);
    expect(schema.safeParse({ weather: 'rain', user_id: 'someone-else' }).success).toBe(false);
  });
  it('accepts accident only as true or false', () => {
    expect(schema.safeParse({ weather: 'rain', pooped: true, accident: true }).success).toBe(true);
    expect(schema.safeParse({ weather: 'rain', accident: false }).success).toBe(true);
    expect(schema.safeParse({ weather: 'rain', accident: 'yes' }).success).toBe(false);
  });
});
