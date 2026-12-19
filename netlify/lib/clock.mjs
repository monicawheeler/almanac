import { REMINDER_TIME_ZONE } from '../../public/js/config.js';

/** The date and hour right now in the reminder time zone, such as { day: '2026-12-19', hour: 8 }. */
export function localNow(now = new Date(), timeZone = REMINDER_TIME_ZONE) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}
