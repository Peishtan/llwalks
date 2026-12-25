import { describe, expect, it } from 'vitest';
import { accidentSummaryState, countMonthAccidents } from '@/lib/accident-summary';

describe('monthly accident summary', () => {
  it('shows "no accidents" for a month without any, without asking the AI', () => {
    expect(accidentSummaryState(0)).toBe('none');
  });

  it('treats one or two accidents as too few to call a pattern', () => {
    expect(accidentSummaryState(1)).toBe('too_few');
    expect(accidentSummaryState(2)).toBe('too_few');
    expect(accidentSummaryState(3)).toBe('ready');
  });

  it('counts only accidents in the viewed Seattle month', () => {
    const activities = [
      { logged_at: '2026-12-15T20:00:00Z', accident: true },
      { logged_at: '2026-12-16T20:00:00Z', accident: false },
      { logged_at: '2026-12-17T20:00:00Z' },
      { logged_at: '2026-11-15T20:00:00Z', accident: true },
      // 05:00 UTC on Jan 1 is still Dec 31 evening in Seattle.
      { logged_at: '2027-01-01T05:00:00Z', accident: true },
    ];
    expect(countMonthAccidents(activities, '2026-12')).toBe(2);
    expect(countMonthAccidents(activities, '2026-11')).toBe(1);
    expect(countMonthAccidents(activities, '2027-01')).toBe(0);
  });
});
