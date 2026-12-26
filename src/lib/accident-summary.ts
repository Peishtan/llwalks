import { toSeattleMonthStr } from '@/lib/timezone';
import { accidentTypesForRecord, type AccidentType, type AccidentTypeFilter, type AccidentTypeRecord } from '@/lib/accident-types';

/** Fewer accidents than this in a month is too little to call a pattern. */
export const MIN_ACCIDENTS_FOR_PATTERNS = 3;

export type AccidentSummaryState = 'none' | 'too_few' | 'ready';

export interface AccidentRecord extends AccidentTypeRecord {
  logged_at: string;
}

/** Saved accident records in the given Seattle month ("YYYY-MM"). */
export const monthAccidentRecords = (activities: AccidentRecord[], month: string): AccidentRecord[] =>
  activities.filter(a => a.accident === true && toSeattleMonthStr(a.logged_at) === month);

/** Accident records matching all types or one selected type. Multi-type records match each of their types. */
export const filterAccidentRecords = (records: AccidentRecord[], filter: AccidentTypeFilter): AccidentRecord[] =>
  filter === 'all' ? records : records.filter(record => accidentTypesForRecord(record).includes(filter));

/** Number of saved records marked as an accident in the given Seattle month ("YYYY-MM"). */
export const countMonthAccidents = (activities: AccidentRecord[], month: string): number =>
  monthAccidentRecords(activities, month).length;

export const countMonthAccidentsByType = (activities: AccidentRecord[], month: string, filter: AccidentTypeFilter): number =>
  filterAccidentRecords(monthAccidentRecords(activities, month), filter).length;

/** Separate totals for the three types; a multi-type record contributes to each type. */
export function monthAccidentTypeCounts(activities: AccidentRecord[], month: string): Record<AccidentType, number> {
  const counts: Record<AccidentType, number> = { pee: 0, poop: 0, vomit: 0 };
  monthAccidentRecords(activities, month).forEach(record => {
    accidentTypesForRecord(record).forEach(type => { counts[type] += 1; });
  });
  return counts;
}

/** Whether a month has enough accidents for the AI to look for patterns. */
export function accidentSummaryState(accidents: number): AccidentSummaryState {
  if (accidents === 0) return 'none';
  return accidents < MIN_ACCIDENTS_FOR_PATTERNS ? 'too_few' : 'ready';
}
