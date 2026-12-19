import { daysBetween, isDate } from './dates.js';

const byStart = (a, b) => (a.start < b.start ? -1 : 1);

/**
 * Checks a full list of periods. Returns a message for the first problem, or null.
 * `latest` is the latest date allowed.
 */
export function checkPeriods(periods, latest) {
  const sorted = [...periods].sort(byStart);
  for (const [index, { start, end }] of sorted.entries()) {
    if (!isDate(start) || (end !== null && !isDate(end))) return 'Pick a date.';
    if (start > latest || (end && end > latest)) return 'Pick today or an earlier date.';
    if (end && end < start) return 'The end date can’t be before the start date.';
    const next = sorted[index + 1];
    if (!next) continue;
    if (!end) return 'Mark the end of your current period first.';
    if (next.start <= end) return 'That overlaps another period.';
  }
  return null;
}

/** Complete cycles, newest first. A cycle runs from one period start to the next. */
export function cycles(periods) {
  const sorted = [...periods].sort(byStart);
  return sorted.slice(0, -1).map((period, index) => ({
    start: period.start,
    length: daysBetween(period.start, sorted[index + 1].start),
    periodDays: daysBetween(period.start, period.end) + 1,
  })).reverse();
}
