import { describe, expect, it } from 'vitest';
import { hasAccidentOnDay } from '@/lib/accidents';

const day = new Date(2026, 11, 10);

describe('calendar accident markers', () => {
  it('marks a day with at least one accident', () => {
    expect(hasAccidentOnDay([
      { logged_at: '2026-12-10T20:00:00Z', accident: false },
      { logged_at: '2026-12-10T21:00:00Z', accident: true },
    ], day)).toBe(true);
  });

  it('leaves days without accidents unmarked, including missing flags', () => {
    expect(hasAccidentOnDay([
      { logged_at: '2026-12-10T20:00:00Z', accident: false },
      { logged_at: '2026-12-10T20:00:00Z' },
      { logged_at: '2026-12-10T20:00:00Z', accident: null },
    ], day)).toBe(false);
  });

  it('uses the Seattle calendar day, not the UTC day', () => {
    // 05:00 UTC on Dec 11 is still Dec 10 evening in Seattle.
    const late = [{ logged_at: '2026-12-11T05:00:00Z', accident: true }];
    expect(hasAccidentOnDay(late, day)).toBe(true);
    expect(hasAccidentOnDay(late, new Date(2026, 11, 11))).toBe(false);
  });
});
