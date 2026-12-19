import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cycleInfo, phaseOf } from '../public/js/body.js';
import { predict } from '../public/js/predict.js';

test('a 28-day cycle follows the expected phases', () => {
  const phases = Array.from({ length: 28 }, (_, index) => phaseOf(index + 1, 28, 5));
  assert.deepEqual(phases.slice(0, 5), Array(5).fill('period'));
  assert.equal(phases[5], 'follicles');
  assert.equal(phases[10], 'follicles');
  assert.deepEqual(phases.slice(11, 13), ['ready', 'ready']);
  assert.equal(phases[13], 'ovulation');
  assert.equal(phases[14], 'egg');
  assert.equal(phases[15], 'progesterone');
  assert.equal(phases[22], 'progesterone');
  assert.deepEqual(phases.slice(23), Array(5).fill('falling'));
});

test('a longer cycle keeps ovulation 14 days before the next period', () => {
  assert.equal(phaseOf(18, 32, 5), 'ovulation');
  assert.equal(phaseOf(17, 32, 5), 'ready');
});

const periods = [
  { start: '2026-09-01', end: '2026-09-05' },
  { start: '2026-09-28', end: '2026-10-02' },
  { start: '2026-10-26', end: '2026-10-30' },
  { start: '2026-11-25', end: '2026-11-29' },
];
const today = '2026-12-18';
const prediction = predict(periods, today);

test('past cycles use their real lengths', () => {
  // Oct 26 to Nov 25 is a 30-day cycle, so ovulation lands on day 16: Nov 10.
  assert.deepEqual(cycleInfo('2026-11-10', periods, prediction, today), {
    cycleDay: 16,
    cycleLength: 30,
    predicted: false,
    phase: 'ovulation',
  });
});

test('the current cycle runs to the predicted start', () => {
  const info = cycleInfo(today, periods, prediction, today);
  assert.equal(info.cycleDay, 24);
  assert.equal(info.phase, 'falling');
  assert.equal(cycleInfo('2026-12-17', periods, prediction, today).phase, 'progesterone');
});

test('days after the predicted start belong to a predicted cycle', () => {
  const info = cycleInfo('2026-12-24', periods, prediction, today);
  assert.equal(info.predicted, true);
  assert.equal(info.cycleDay, 2);
  assert.equal(info.phase, 'period');
});

test('a late period keeps today in the current cycle', () => {
  const late = '2026-12-26';
  const info = cycleInfo(late, periods, predict(periods, late), late);
  assert.equal(info.predicted, false);
  assert.equal(info.phase, 'falling');
});

test('nothing before the first period', () => {
  assert.equal(cycleInfo('2026-08-20', periods, prediction, today), null);
});
