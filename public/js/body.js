import { addDays, daysBetween } from './dates.js';

/** Days from ovulation to the next period. This part of the cycle stays close to 14 days for most people. */
export const LUTEAL_DAYS = 14;

/** The last days of the cycle, when hormones fall before the next period. */
const FALLING_DAYS = 5;

/** Which phase a cycle day is in, given the cycle's length and how many days its period ran. */
export function phaseOf(cycleDay, cycleLength, periodDays) {
  const ovulation = cycleLength - LUTEAL_DAYS;
  if (cycleDay <= periodDays) return 'period';
  if (cycleDay < ovulation - 2) return 'follicles';
  if (cycleDay < ovulation) return 'ready';
  if (cycleDay === ovulation) return 'ovulation';
  if (cycleDay === ovulation + 1) return 'egg';
  if (cycleDay > cycleLength - FALLING_DAYS) return 'falling';
  return 'progesterone';
}

/**
 * Works out where `day` falls in a cycle.
 * Past cycles use their real start dates. The current cycle ends at the predicted next start,
 * and days after that belong to predicted cycles. Returns null before the first recorded period.
 */
export function cycleInfo(day, periods, prediction, currentDay) {
  const sorted = [...periods].sort((a, b) => (a.start < b.start ? -1 : 1));
  const index = sorted.findLastIndex((period) => period.start <= day);
  if (index === -1) return null;

  const period = sorted[index];
  const next = sorted[index + 1];
  if (next) {
    return describe(day, period.start, daysBetween(period.start, next.start), periodDaysOf(period, currentDay), false);
  }
  if (!prediction) return null;

  const { cycleLength, periodLength, nextStart } = prediction;
  const ownDays = Math.max(periodDaysOf(period, currentDay, periodLength), 1);

  // On or before today with no new start marked: still the current cycle, running late.
  if (day < nextStart || day <= currentDay) {
    const length = Math.max(cycleLength, daysBetween(period.start, day) + 1);
    return describe(day, period.start, length, ownDays, false);
  }

  // Future days past the predicted start belong to predicted cycles.
  let start = nextStart;
  while (daysBetween(start, day) >= cycleLength) start = addDays(start, cycleLength);
  return describe(day, start, cycleLength, periodLength, true);
}

/** How many days a period ran. One in progress counts at least through today, or its typical length. */
function periodDaysOf(period, currentDay, typical = 0) {
  if (period.end) return daysBetween(period.start, period.end) + 1;
  return Math.max(daysBetween(period.start, currentDay) + 1, typical);
}

function describe(day, start, cycleLength, periodDays, predicted) {
  const cycleDay = daysBetween(start, day) + 1;
  return { cycleDay, cycleLength, predicted, phase: phaseOf(cycleDay, cycleLength, periodDays) };
}
