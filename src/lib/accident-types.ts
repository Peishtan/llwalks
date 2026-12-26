export const ACCIDENT_TYPE_OPTIONS = [
  { value: 'pee', label: 'Pee' },
  { value: 'poop', label: 'Poop' },
  { value: 'vomit', label: 'Vomit' },
] as const;

export type AccidentType = typeof ACCIDENT_TYPE_OPTIONS[number]['value'];
export type AccidentTypeFilter = AccidentType | 'all';

export interface AccidentTypeRecord {
  activity_type?: string;
  accident?: boolean | null;
  accident_types?: string[] | null;
}

export function isAccidentType(value: unknown): value is AccidentType {
  return typeof value === 'string' && ACCIDENT_TYPE_OPTIONS.some(option => option.value === value);
}

/** Saved types win; older accident rows fall back to their pee/poop activity type. */
export function accidentTypesForRecord(record: AccidentTypeRecord): AccidentType[] {
  const saved = Array.isArray(record.accident_types) ? record.accident_types.filter(isAccidentType) : [];
  const unique = [...new Set(saved)];
  if (unique.length > 0) return unique;
  if (record.accident === true && (record.activity_type === 'pee' || record.activity_type === 'poop')) {
    return [record.activity_type];
  }
  return [];
}

export function accidentTypeLabels(types: AccidentType[]): string[] {
  return ACCIDENT_TYPE_OPTIONS.filter(option => types.includes(option.value)).map(option => option.label);
}
