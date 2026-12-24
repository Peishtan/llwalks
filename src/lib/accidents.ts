import { format } from 'date-fns';
import { toSeattleDateStr } from '@/lib/timezone';

interface AccidentRecord {
  logged_at: string;
  accident?: boolean | null;
}

/**
 * True when a saved record falls on the given calendar cell.
 * The cell's own year/month/day is compared with the record's Seattle date,
 * so the result does not depend on the viewer's timezone.
 */
export const isOnCalendarDay = (utcIso: string, day: Date): boolean =>
  toSeattleDateStr(utcIso) === format(day, 'yyyy-MM-dd');

/** True when at least one saved record on that Seattle day is marked as an accident. */
export const hasAccidentOnDay = (activities: AccidentRecord[], day: Date): boolean =>
  activities.some(a => a.accident === true && isOnCalendarDay(a.logged_at, day));
