import assert from 'node:assert/strict';
import { test } from 'node:test';
import { median, predict, withoutOutlier } from '../public/js/predict.js';

const p = (start, end) => ({ start, end });
const days = (set) => [...set].sort();

test('median takes the middle, averaging an even pair', () => {
  assert.equal(median([30, 28, 29]), 29);
  assert.equal(median([28, 29, 31, 30]), 30);
  assert.equal(median([28, 29]), 29);
});

test('the outlier is set aside only with 4 or more cycles', () => {
  assert.deepEqual(withoutOutlier([28, 29, 40, 28], 28), [28, 29, 28]);
  assert.deepEqual(withoutOutlier([28, 40, 29], 29), [28, 40, 29]);
});

test('likely days follow typical lengths; possible days span the spread', () => {
  const periods = [p('2026-08-23', '2026-08-27'), p('2026-09-20', '2026-09-24'), p('2026-10-19', '2026-10-23'), p('2026-11-15', '2026-11-19')];
  const result = predict(periods, '2026-12-01');
  assert.equal(result.cycleLength, 28);
  assert.equal(result.periodLength, 5);
  assert.equal(result.nextStart, '2026-12-13');
  assert.deepEqual(days(result.likely), ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']);
  // Cycles of 28, 29, 27: possible starts Dec 12 to Dec 14, so possible days Dec 12 and Dec 18.
  assert.deepEqual(days(result.possible), ['2026-12-12', '2026-12-18']);
});

test('one odd month does not widen the possible days', () => {
  const periods = [p('2026-07-01', '2026-07-05'), p('2026-07-29', '2026-08-02'), p('2026-09-07', '2026-09-11'), p('2026-10-05', '2026-10-09'), p('2026-11-02', '2026-11-06')];
  const result = predict(periods, '2026-11-20');
  assert.equal(result.cycleLength, 28);
  assert.deepEqual(days(result.possible), []);
});

test('a period in progress shows its remaining days as likely', () => {
  const periods = [p('2026-09-20', '2026-09-24'), p('2026-10-18', '2026-10-22'), p('2026-11-15', '2026-11-19'), p('2026-12-13', null)];
  const result = predict(periods, '2026-12-15');
  assert.ok(result.likely.has('2026-12-16') && result.likely.has('2026-12-17'));
  assert.ok(!result.likely.has('2026-12-15') && !result.likely.has('2026-12-18'));
  assert.equal(result.nextStart, '2027-01-10');
});

test('no prediction without a complete cycle', () => {
  assert.equal(predict([p('2026-12-13', null)], '2026-12-15'), null);
});
