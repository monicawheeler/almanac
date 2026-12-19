import { COMING_DAYS_AHEAD, END_DAYS_PAST } from './config.js';
import { daysBetween } from './dates.js';
import { predict } from './predict.js';

/**
 * Which reminders are due on `day`. Each has a `kind` and a `ref` that makes it unique,
 * so the same reminder is never sent twice.
 */
export function dueReminders(periods, day) {
  const prediction = predict(periods, day);
  if (!prediction) return [];

  const last = [...periods].sort((a, b) => (a.start < b.start ? -1 : 1)).at(-1);
  const due = [];

  // Once, a set number of days before the predicted start.
  if (last.end && daysBetween(day, prediction.nextStart) === COMING_DAYS_AHEAD) {
    due.push({ kind: 'coming', ref: prediction.nextStart });
  }

  // Every morning once a period runs past its typical length with no end marked.
  if (!last.end) {
    const dayOfPeriod = daysBetween(last.start, day) + 1;
    if (dayOfPeriod >= prediction.periodLength + END_DAYS_PAST) due.push({ kind: 'end', ref: day });
  }

  return due;
}
