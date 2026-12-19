// Days are YYYY-MM-DD strings. They sort and compare as text, and have no time zone to go wrong.

const toUTC = (day) => new Date(`${day}T00:00:00Z`);
const fromUTC = (date) => date.toISOString().slice(0, 10);

/** Today by the device's own clock. */
export function today(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = toUTC(value);
  return !Number.isNaN(date.getTime()) && fromUTC(date) === value;
}

export function addDays(day, count) {
  const date = toUTC(day);
  date.setUTCDate(date.getUTCDate() + count);
  return fromUTC(date);
}

export const daysBetween = (from, to) => Math.round((toUTC(to) - toUTC(from)) / 86_400_000);

export const format = (day, options) =>
  new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(toUTC(day));

export const longDate = (day) => format(day, { weekday: 'long', month: 'long', day: 'numeric' });

export const monthDay = (day) => format(day, { month: 'long', day: 'numeric' });

/** True when `day` falls in a marked period. One still in progress runs through today. */
export const isConfirmed = (day, periods, currentDay) =>
  periods.some(({ start, end }) => day >= start && day <= (end ?? currentDay));

/** "November 14 – 18, 2026", in the reader's own language. */
export const dateRange = (from, to) =>
  new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).formatRange(
    toUTC(from),
    toUTC(to),
  );
