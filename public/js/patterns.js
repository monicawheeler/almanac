import { cycleInfo, LUTEAL_DAYS } from './body.js';
import { PATTERN_CYCLES, PATTERN_MATCHES, PATTERN_WINDOW } from './config.js';
import { addDays, daysBetween } from './dates.js';

/**
 * Lines up a cycle day by phase. Up to ovulation it counts from the period start;
 * after ovulation it counts back from the next period, so premenstrual days match across
 * cycles of different lengths. `n` is 1 on the first day, or 1 on the day before the next period.
 */
export function align(cycleDay, cycleLength) {
  return cycleDay <= cycleLength - LUTEAL_DAYS
    ? { from: 'start', n: cycleDay }
    : { from: 'end', n: cycleLength + 1 - cycleDay };
}

/** The cycle day that sits at an aligned position, or null if that cycle has no such day. */
function cycleDayAt({ from, n }, cycleLength) {
  const day = from === 'start' ? n : cycleLength + 1 - n;
  return day >= 1 && day <= cycleLength ? day : null;
}

/** Complete cycles, oldest first: each runs from one marked start to the next. */
export function completeCycles(periods) {
  const sorted = [...periods].sort((a, b) => (a.start < b.start ? -1 : 1));
  return sorted.slice(0, -1).map((period, index) => ({
    start: period.start,
    length: daysBetween(period.start, sorted[index + 1].start),
  }));
}

const FIELDS = ['mood', 'energy'];
const LEVELS = ['low', 'good'];

/**
 * Patterns for `day`: for each of mood and energy, low and good, how many of the last
 * complete cycles had that logged at the same point, give or take a day.
 * Returns only those seen in enough cycles, each with the cycles it matched.
 */
export function patternsFor(day, periods, prediction, currentDay, logs) {
  const info = cycleInfo(day, periods, prediction, currentDay);
  if (!info) return [];
  const cycleStart = addDays(day, 1 - info.cycleDay);
  const recent = completeCycles(periods)
    .filter((cycle) => cycle.start < cycleStart)
    .slice(-PATTERN_CYCLES);
  if (recent.length < PATTERN_CYCLES) return [];

  const target = align(info.cycleDay, info.cycleLength);
  const found = [];
  for (const field of FIELDS) {
    for (const level of LEVELS) {
      const matched = recent.filter((cycle) => {
        for (let shift = -PATTERN_WINDOW; shift <= PATTERN_WINDOW; shift += 1) {
          const cycleDay = cycleDayAt({ ...target, n: target.n + shift }, cycle.length);
          if (cycleDay && logs.get(addDays(cycle.start, cycleDay - 1))?.[field] === level) return true;
        }
        return false;
      });
      if (matched.length >= PATTERN_MATCHES) {
        found.push({ field, level, cycles: new Set(matched.map((cycle) => cycle.start)) });
      }
    }
  }
  return found;
}

const SUGGESTIONS = {
  'low mood': 'A good day to reach out to a friend or your partner for support.',
  'low energy': 'Consider a lighter day and some extra rest.',
  'low both': 'Go easy on yourself today, and reach out to someone you trust.',
  'good mood': 'A nice day for plans with people you enjoy.',
  'good energy': 'A good day to tackle something you’ve been putting off.',
  'good both': 'A great day for plans and for getting things done.',
};

const sentence = (what, count, key) =>
  `You logged ${what} around this point in ${count} of your last ${PATTERN_CYCLES} cycles. ${SUGGESTIONS[key]}`;

/** Turns patterns into messages. Mood and energy at the same level share one message when they matched together. */
export function messagesFor(patterns) {
  const messages = [];
  for (const level of LEVELS) {
    const mood = patterns.find((pattern) => pattern.field === 'mood' && pattern.level === level);
    const energy = patterns.find((pattern) => pattern.field === 'energy' && pattern.level === level);
    const together = mood && energy ? [...mood.cycles].filter((start) => energy.cycles.has(start)).length : 0;
    if (together >= PATTERN_MATCHES) {
      messages.push(sentence(`${level} mood and ${level} energy`, together, `${level} both`));
      continue;
    }
    for (const pattern of [mood, energy].filter(Boolean)) {
      messages.push(sentence(`${level} ${pattern.field}`, pattern.cycles.size, `${level} ${pattern.field}`));
    }
  }
  return messages;
}

/** Logs as a Map by day, for quick lookups. */
export const logsByDay = (logs) => new Map(logs.map((log) => [log.day, log]));
