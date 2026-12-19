import assert from 'node:assert/strict';
import { test } from 'node:test';
import { localNow } from '../netlify/lib/clock.mjs';
import { dueReminders } from '../public/js/reminders.js';

const finished = [
  { start: '2026-09-01', end: '2026-09-05' },
  { start: '2026-09-29', end: '2026-10-03' },
  { start: '2026-10-27', end: '2026-10-31' },
  { start: '2026-11-24', end: '2026-11-28' },
];

test('"period coming" is due exactly 7 days before the predicted start', () => {
  // 28-day cycles: next start Dec 22, so the reminder is Dec 15.
  assert.deepEqual(dueReminders(finished, '2026-12-15'), [{ kind: 'coming', ref: '2026-12-22' }]);
  assert.deepEqual(dueReminders(finished, '2026-12-14'), []);
  assert.deepEqual(dueReminders(finished, '2026-12-16'), []);
});

test('"mark the end" starts 2 days past the typical length and repeats daily', () => {
  const open = [...finished, { start: '2026-12-22', end: null }];
  // Typical length is 5 days, so day 7 (Dec 28) is the first reminder.
  assert.deepEqual(dueReminders(open, '2026-12-27'), []);
  assert.deepEqual(dueReminders(open, '2026-12-28'), [{ kind: 'end', ref: '2026-12-28' }]);
  assert.deepEqual(dueReminders(open, '2026-12-29'), [{ kind: 'end', ref: '2026-12-29' }]);
});

test('no "coming" reminder while a period is in progress', () => {
  const open = [...finished, { start: '2026-12-22', end: null }];
  assert.ok(!dueReminders(open, '2027-01-12').some((reminder) => reminder.kind === 'coming'));
});

test('the reminder hour follows Chicago through daylight saving time', () => {
  assert.deepEqual(localNow(new Date('2026-12-19T14:00:00Z')), { day: '2026-12-19', hour: 8 });
  assert.deepEqual(localNow(new Date('2026-12-19T13:00:00Z')), { day: '2026-12-19', hour: 7 });
  assert.deepEqual(localNow(new Date('2026-07-01T13:00:00Z')), { day: '2026-07-01', hour: 8 });
  assert.deepEqual(localNow(new Date('2026-07-01T14:00:00Z')), { day: '2026-07-01', hour: 9 });
});
