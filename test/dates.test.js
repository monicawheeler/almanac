import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, daysBetween, isConfirmed, isDate, today } from '../public/js/dates.js';

test('days cross months, years and clock changes cleanly', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-03-07', 2), '2026-03-09');
  assert.equal(daysBetween('2026-10-31', '2026-11-02'), 2);
});

test('today uses the local date, not UTC', () => {
  assert.equal(today(new Date(2026, 11, 17, 23, 30)), '2026-12-17');
});

test('only real dates pass', () => {
  assert.equal(isDate('2026-12-17'), true);
  for (const value of ['2026-02-30', '2026-13-01', '12/17/2026', '', null, 20261217]) assert.equal(isDate(value), false);
});

test('a finished period is confirmed from its start through its end', () => {
  const periods = [{ start: '2026-12-01', end: '2026-12-05' }];
  const confirmed = (day) => isConfirmed(day, periods, '2026-12-17');
  assert.deepEqual(['2026-11-30', '2026-12-01', '2026-12-05', '2026-12-06'].map(confirmed), [false, true, true, false]);
});

test('a period in progress is confirmed through today and no further', () => {
  const periods = [{ start: '2026-12-15', end: null }];
  const confirmed = (day) => isConfirmed(day, periods, '2026-12-17');
  assert.deepEqual(['2026-12-14', '2026-12-15', '2026-12-17', '2026-12-18'].map(confirmed), [false, true, true, false]);
});
