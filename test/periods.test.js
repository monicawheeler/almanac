import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkPeriods, cycles } from '../public/js/periods.js';

const latest = '2026-12-18';
const p = (start, end) => ({ start, end });

test('a clean list passes', () => {
  assert.equal(checkPeriods([p('2026-11-14', '2026-11-18'), p('2026-12-12', null)], latest), null);
});

test('problems are caught', () => {
  assert.match(checkPeriods([p('2026-11-14', '2026-11-18'), p('2026-11-18', '2026-11-20')], latest), /overlaps/);
  assert.match(checkPeriods([p('2026-11-14', '2026-11-10')], latest), /before the start/);
  assert.match(checkPeriods([p('2026-11-14', null), p('2026-12-01', null)], latest), /end of your current/);
  assert.match(checkPeriods([p('2026-12-20', '2026-12-22')], latest), /earlier date/);
  assert.match(checkPeriods([p('2026-02-30', '2026-03-02')], latest), /Pick a date/);
});

test('cycles run start to start, newest first, with period days counted inclusively', () => {
  const list = [p('2026-09-20', '2026-09-24'), p('2026-10-18', '2026-10-22'), p('2026-11-15', '2026-11-19'), p('2026-12-13', null)];
  assert.deepEqual(cycles(list), [
    { start: '2026-11-15', length: 28, periodDays: 5 },
    { start: '2026-10-18', length: 28, periodDays: 5 },
    { start: '2026-09-20', length: 28, periodDays: 5 },
  ]);
  assert.deepEqual(cycles([p('2026-12-13', null)]), []);
});
