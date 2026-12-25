import { toSeattleMonthStr } from '@/lib/timezone';

/** Fewer accidents than this in a month is too little to call a pattern. */
export const MIN_ACCIDENTS_FOR_PATTERNS = 3;

export type AccidentSummaryState = 'none' | 'too_few' | 'ready';

interface AccidentRecord {
  logged_at: string;
  accident?: boolean | null;
}

/** Number of saved records marked as an accident in the given Seattle month ("YYYY-MM"). */
export const countMonthAccidents = (activities: AccidentRecord[], month: string): number =>
  activities.filter(a => a.accident === true && toSeattleMonthStr(a.logged_at) === month).length;

/** Whether a month has enough accidents for the AI to look for patterns. */
export function accidentSummaryState(accidents: number): AccidentSummaryState {
  if (accidents === 0) return 'none';
  return accidents < MIN_ACCIDENTS_FOR_PATTERNS ? 'too_few' : 'ready';
}
