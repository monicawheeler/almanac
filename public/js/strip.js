import { addDays, format, isConfirmed, longDate } from './dates.js';

const DAYS_BACK = 60;
const DAYS_AHEAD = 35;

const LABELS = {
  confirmed: 'period confirmed',
  likely: 'period likely',
  possible: 'period possible',
  none: 'no activity',
};

/** Marked days win over predictions, and likely wins over possible. */
function stateOf(day, periods, prediction, currentDay) {
  if (isConfirmed(day, periods, currentDay)) return 'confirmed';
  if (prediction?.likely.has(day)) return 'likely';
  if (prediction?.possible.has(day)) return 'possible';
  return 'none';
}

/** Draws the day strip into `list`, an <ol>. Each day is built from the <template> in index.html. */
export function drawStrip(list, template, periods, prediction, currentDay, selectedDay) {
  const days = [];
  for (let offset = -DAYS_BACK; offset <= DAYS_AHEAD; offset += 1) {
    const day = addDays(currentDay, offset);
    const state = stateOf(day, periods, prediction, currentDay);
    const item = template.content.firstElementChild.cloneNode(true);

    item.dataset.state = state;
    if (day === currentDay) item.setAttribute('aria-current', 'date');
    item.querySelector('time').dateTime = day;

    // One day is selected and is the strip's only tab stop; arrow keys move between days.
    const button = item.querySelector('button');
    button.dataset.day = day;
    button.setAttribute('aria-pressed', String(day === selectedDay));
    button.tabIndex = day === selectedDay ? 0 : -1;

    const parts = [longDate(day)];
    if (day === currentDay) parts.push('today');
    parts.push(LABELS[state]);
    item.querySelector('.full').textContent = parts.join(', ');

    item.querySelector('.month').textContent = day.endsWith('-01') || offset === -DAYS_BACK ? format(day, { month: 'short' }) : '';
    item.querySelector('.weekday').textContent = format(day, { weekday: 'narrow' });
    item.querySelector('.number').textContent = format(day, { day: 'numeric' });
    days.push(item);
  }
  list.replaceChildren(...days);
}

/** Scrolls the strip so `day` sits in the middle. */
export function centerDay(scroller, day) {
  const item = scroller.querySelector(`[data-day="${day}"]`)?.closest('li');
  if (item) scroller.scrollLeft = item.offsetLeft - (scroller.clientWidth - item.offsetWidth) / 2;
}

export const showToday = (scroller) => centerDay(scroller, scroller.querySelector('[aria-current] [data-day]').dataset.day);
