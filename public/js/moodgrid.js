import { cycleInfo, LUTEAL_DAYS } from './body.js';
import { addDays, format } from './dates.js';
import { completeCycles } from './patterns.js';

const LABELS = { low: 'Low', okay: 'Okay', good: 'Good' };
const shortDate = (day) => format(day, { month: 'short', day: 'numeric', year: 'numeric' });

/** Every cycle with its length, newest first. The current one ends at its predicted length. */
function rows(periods, prediction, currentDay) {
  const all = completeCycles(periods);
  const last = periods.at(-1);
  const info = last && cycleInfo(currentDay, periods, prediction, currentDay);
  if (info && !info.predicted) all.push({ start: last.start, length: info.cycleLength, current: true });
  return all.reverse();
}

function cell(tag, text, attributes = {}) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

/**
 * Builds a table for one field (mood or energy). Columns line up by phase: days from the
 * period start, then the days before the next period, so matching points stack in a column.
 */
export function buildGrid(field, caption, periods, prediction, currentDay, logs) {
  const cycles = rows(periods, prediction, currentDay);
  const fromStart = Math.max(...cycles.map((cycle) => cycle.length - LUTEAL_DAYS), 1);

  const table = cell('table', undefined, { class: 'pattern-grid' });
  table.append(cell('caption', caption));

  const groups = cell('tr');
  groups.append(cell('td'), cell('th', 'Days from period start', { colspan: fromStart, scope: 'colgroup' }));
  groups.append(cell('th', 'Days before next period', { colspan: LUTEAL_DAYS, scope: 'colgroup', class: 'split' }));

  const days = cell('tr');
  days.append(cell('th', 'Cycle started', { scope: 'col', class: 'row-head' }));
  for (let n = 1; n <= fromStart; n += 1) days.append(cell('th', String(n), { scope: 'col' }));
  for (let n = LUTEAL_DAYS; n >= 1; n -= 1) {
    days.append(cell('th', String(n), { scope: 'col', class: n === LUTEAL_DAYS ? 'split' : '' }));
  }
  table.append(cell('thead'), cell('tbody'));
  table.tHead.append(groups, days);

  for (const cycle of cycles) {
    const row = cell('tr');
    row.append(cell('th', `${shortDate(cycle.start)}${cycle.current ? ' (now)' : ''}`, { scope: 'row', class: 'row-head' }));
    const cycleDays = [
      ...Array.from({ length: fromStart }, (_, index) => (index + 1 <= cycle.length - LUTEAL_DAYS ? index + 1 : null)),
      ...Array.from({ length: LUTEAL_DAYS }, (_, index) => {
        const day = cycle.length + 1 - (LUTEAL_DAYS - index);
        return day >= 1 ? day : null;
      }),
    ];
    cycleDays.forEach((cycleDay, index) => {
      const td = cell('td', undefined, index === fromStart ? { class: 'split' } : {});
      const day = cycleDay && addDays(cycle.start, cycleDay - 1);
      const level = day && day <= currentDay ? logs.get(day)?.[field] : undefined;
      td.dataset.level = !cycleDay ? 'none' : day > currentDay ? 'future' : (level ?? 'empty');
      td.append(cell('span', level ? LABELS[level] : cycleDay && day <= currentDay ? 'Not logged' : '', { class: 'visually-hidden' }));
      row.append(td);
    });
    table.tBodies[0].append(row);
  }
  return table;
}
