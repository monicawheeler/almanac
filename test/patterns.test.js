import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays } from '../public/js/dates.js';
import { align, logsByDay, messagesFor, patternsFor } from '../public/js/patterns.js';
import { predict } from '../public/js/predict.js';
import { dueReminders } from '../public/js/reminders.js';

test('days line up from the start before ovulation, and from the next period after', () => {
  assert.deepEqual(align(3, 28), { from: 'start', n: 3 });
  assert.deepEqual(align(14, 28), { from: 'start', n: 14 });
  assert.deepEqual(align(15, 28), { from: 'end', n: 14 });
  assert.deepEqual(align(28, 28), { from: 'end', n: 1 });
  // Two days before the next period lines up whether the cycle is 26 or 31 days.
  assert.deepEqual(align(25, 26), align(30, 31));
});

// Five complete cycles of varying length, then the current one.
const starts = ['2026-06-01', '2026-06-29', '2026-07-25', '2026-08-25', '2026-09-22', '2026-10-20'];
const periods = starts.map((start, index) => ({ start, end: index < starts.length - 1 ? addDays(start, 4) : addDays(start, 4) }));
const today = '2026-11-14';
const prediction = predict(periods, today);

/** Logs low mood a set number of days before each listed cycle's next start. */
function lowBefore(daysBefore, cycleIndexes, extra = {}) {
  const logs = [];
  for (const index of cycleIndexes) logs.push({ day: addDays(starts[index + 1], -daysBefore), mood: 'low', ...extra });
  return logsByDay(logs);
}

test('a pattern needs 3 of the last 4 cycles, give or take a day', () => {
  // Current cycle started Oct 20; predicted 28 days, so Nov 14 is 3 days before the next start.
  const logs = lowBefore(3, [1, 2, 3]);
  const found = patternsFor(today, periods, prediction, today, logs);
  assert.equal(found.length, 1);
  assert.equal(found[0].field, 'mood');
  assert.equal(found[0].cycles.size, 3);
  // One day off still counts.
  assert.equal(patternsFor(today, periods, prediction, today, lowBefore(4, [1, 2, 3])).length, 1);
  // Two days off doesn't.
  assert.equal(patternsFor(today, periods, prediction, today, lowBefore(5, [1, 2, 3])).length, 0);
});

test('only the last 4 complete cycles count', () => {
  // Cycle 0 is the fifth-most-recent, so 2 recent matches plus it isn't enough.
  assert.equal(patternsFor(today, periods, prediction, today, lowBefore(3, [0, 2, 3])).length, 0);
});

test('fewer than 4 complete cycles means no patterns yet', () => {
  const few = periods.slice(2);
  assert.deepEqual(patternsFor(today, few, predict(few, today), today, lowBefore(3, [2, 3])), []);
});

test('messages name the count and combine matching mood and energy', () => {
  const both = lowBefore(3, [1, 2, 3, 4], { energy: 'low' });
  const messages = messagesFor(patternsFor(today, periods, prediction, today, both));
  assert.deepEqual(messages, [
    'You logged low mood and low energy around this point in 4 of your last 4 cycles. Go easy on yourself today, and reach out to someone you trust.',
  ]);
  const moodOnly = messagesFor(patternsFor(today, periods, prediction, today, lowBefore(3, [1, 2, 3])));
  assert.match(moodOnly[0], /^You logged low mood around this point in 3 of your last 4 cycles\. A good day to reach out/);
});

test('the pattern reminder comes on the first morning only', () => {
  // Low mood logged 3 and 4 days before each next start: a two-day stretch.
  const logs = new Map([...lowBefore(3, [1, 2, 3, 4]), ...lowBefore(4, [1, 2, 3, 4])]);
  const kinds = (day) => dueReminders(periods, day, logs).map((reminder) => reminder.kind);
  // Next start Nov 17: the stretch, with the 1-day window, runs Nov 12 to Nov 15.
  assert.ok(!kinds('2026-11-11').includes('pattern'));
  assert.ok(kinds('2026-11-12').includes('pattern'));
  assert.ok(!kinds('2026-11-13').includes('pattern'));
});
