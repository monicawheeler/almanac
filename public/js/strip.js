import { addDays, format, isConfirmed, longDate } from './dates.js';

const DAYS_BACK = 60;
const DAYS_AHEAD = 35;

/** Draws the day strip into `list`, an <ol>. Each day is built from the <template> in index.html. */
export function drawStrip(list, template, periods, currentDay) {
  const days = [];
  for (let offset = -DAYS_BACK; offset <= DAYS_AHEAD; offset += 1) {
    const day = addDays(currentDay, offset);
    const confirmed = isConfirmed(day, periods, currentDay);
    const item = template.content.firstElementChild.cloneNode(true);

    item.dataset.state = confirmed ? 'confirmed' : 'none';
    if (day === currentDay) item.setAttribute('aria-current', 'date');
    item.querySelector('time').dateTime = day;

    const parts = [longDate(day)];
    if (day === currentDay) parts.push('today');
    parts.push(confirmed ? 'period confirmed' : 'no activity');
    item.querySelector('.full').textContent = parts.join(', ');

    item.querySelector('.month').textContent = day.endsWith('-01') || offset === -DAYS_BACK ? format(day, { month: 'short' }) : '';
    item.querySelector('.weekday').textContent = format(day, { weekday: 'narrow' });
    item.querySelector('.number').textContent = format(day, { day: 'numeric' });
    days.push(item);
  }
  list.replaceChildren(...days);
}

export function showToday(scroller) {
  const item = scroller.querySelector('[aria-current]');
  scroller.scrollLeft = item.offsetLeft - (scroller.clientWidth - item.offsetWidth) / 2;
}
