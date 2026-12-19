import { RECENT_CYCLES } from './config.js';
import { format } from './dates.js';
import { cycles } from './periods.js';

const rows = document.querySelector('#history-rows');
const table = document.querySelector('#history-table');
const empty = document.querySelector('#history-empty');
const showAll = document.querySelector('#show-all');

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const fullDate = (day) => format(day, { month: 'short', day: 'numeric', year: 'numeric' });

export function drawHistory(periods) {
  const list = cycles(periods);
  const expanded = showAll.getAttribute('aria-expanded') === 'true';
  const shown = expanded ? list : list.slice(0, RECENT_CYCLES);

  rows.replaceChildren(
    ...shown.map(({ start, length, periodDays }) => {
      const row = document.createElement('tr');
      for (const text of [fullDate(start), plural(length, 'day'), plural(periodDays, 'day')]) {
        const cell = document.createElement('td');
        cell.textContent = text;
        row.append(cell);
      }
      return row;
    }),
  );
  table.hidden = list.length === 0;
  empty.hidden = list.length > 0;
  showAll.hidden = list.length <= RECENT_CYCLES;
}

export function toggleHistory(periods) {
  const expanded = showAll.getAttribute('aria-expanded') !== 'true';
  showAll.setAttribute('aria-expanded', String(expanded));
  showAll.textContent = expanded ? 'Show recent history' : 'Show all history';
  drawHistory(periods);
}
