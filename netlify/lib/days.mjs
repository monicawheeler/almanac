import { addDays } from '../../public/js/dates.js';

// The phone knows its own date and the server does not, so allow a day either side of UTC.
const utcToday = () => new Date().toISOString().slice(0, 10);

export const latestDay = () => addDays(utcToday(), 1);
export const earliestLogDay = (daysBack) => addDays(utcToday(), -1 - daysBack);
