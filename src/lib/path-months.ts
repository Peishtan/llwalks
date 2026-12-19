import { format } from 'date-fns';

/** All months from launch through six months after the current Seattle month. */
export function getPathMonthOptions(currentMonth: string) {
  const [year, month] = currentMonth.split('-').map(Number);
  const launchIndex = 2026 * 12 + 2;
  const endIndex = Math.max(launchIndex, year * 12 + month - 1 + 6);

  return Array.from({ length: endIndex - launchIndex + 1 }, (_, offset) => {
    const index = launchIndex + offset;
    const date = new Date(Math.floor(index / 12), index % 12, 1);
    return {
      month: date.getMonth(),
      year: date.getFullYear(),
      label: format(date, 'MMMM yyyy'),
    };
  });
}