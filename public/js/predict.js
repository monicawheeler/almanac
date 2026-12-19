import { addDays, daysBetween } from './dates.js';

/** How many recent cycles and periods set your typical lengths. */
export const RECENT = 6;

/** The middle value. With an even count, the two middle values are averaged and rounded. */
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

/** With 4 or more cycles, sets aside the one furthest from typical, so one odd month doesn't widen the range. */
export function withoutOutlier(lengths, typical) {
  if (lengths.length < 4) return lengths;
  const distance = (length) => Math.abs(length - typical);
  const furthest = lengths.reduce((worst, length, index) => (distance(length) > distance(lengths[worst]) ? index : worst), 0);
  return lengths.filter((_, index) => index !== furthest);
}

const range = (from, to) => {
  const days = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
};

/**
 * Predicts the next period from marked periods.
 * Returns null without at least one complete cycle.
 * `likely` and `possible` are Sets of YYYY-MM-DD days; marked days take priority on the strip.
 */
export function predict(periods, currentDay) {
  const sorted = [...periods].sort((a, b) => (a.start < b.start ? -1 : 1));
  if (sorted.length < 2) return null;

  const cycleLengths = sorted.slice(1).map((period, index) => daysBetween(sorted[index].start, period.start)).slice(-RECENT);
  const periodLengths = sorted
    .filter((period) => period.end)
    .map((period) => daysBetween(period.start, period.end) + 1)
    .slice(-RECENT);

  const cycleLength = median(cycleLengths);
  const periodLength = median(periodLengths);
  const last = sorted.at(-1);
  const nextStart = addDays(last.start, cycleLength);

  const likely = new Set(range(nextStart, addDays(nextStart, periodLength - 1)));

  // A period in progress: its remaining days up to the typical length.
  if (!last.end) {
    for (const day of range(addDays(currentDay, 1), addDays(last.start, periodLength - 1))) likely.add(day);
  }

  const spread = withoutOutlier(cycleLengths, cycleLength);
  const earliest = addDays(last.start, Math.min(...spread));
  const latest = addDays(last.start, Math.max(...spread));
  const possible = new Set(range(earliest, addDays(latest, periodLength - 1)).filter((day) => !likely.has(day)));

  return { cycleLength, periodLength, nextStart, likely, possible };
}
