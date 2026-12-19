import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDaysInMonth } from 'date-fns';
import { getPathMonthOptions } from '@/lib/path-months';
import { getSeattleMonthStr } from '@/lib/timezone';

afterEach(() => vi.useRealTimers());

describe('rolling Path calendar', () => {
  it('retains launch and all past months through six months ahead', () => {
    const options = getPathMonthOptions('2026-12');
    expect(options).toHaveLength(16);
    expect(options[0].label).toBe('March 2026');
    expect(options.at(-1).label).toBe('June 2027');
    expect(options.map(o => o.year * 12 + o.month)).toEqual(
      Array.from({ length: 16 }, (_, i) => 2026 * 12 + 2 + i),
    );
  });

  it('continues beyond February 2027 without dropping past months', () => {
    const options = getPathMonthOptions('2027-03');
    expect(options[0].label).toBe('March 2026');
    expect(options.at(-1).label).toBe('September 2027');
    expect(options.find(o => o.label === 'March 2027')).toMatchObject({ month: 2, year: 2027 });
  });

  it('handles year rollover and includes leap-year February', () => {
    const options = getPathMonthOptions('2027-12');
    expect(options.at(-1).label).toBe('June 2028');
    const february = options.find(o => o.label === 'February 2028');
    expect(getDaysInMonth(new Date(february.year, february.month))).toBe(29);
  });

  it('advances only when the month changes in Seattle, not UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-03-01T07:59:00Z'));
    expect(getPathMonthOptions(getSeattleMonthStr()).at(-1).label).toBe('August 2027');
    vi.setSystemTime(new Date('2027-03-01T08:00:00Z'));
    expect(getPathMonthOptions(getSeattleMonthStr()).at(-1).label).toBe('September 2027');
  });
});