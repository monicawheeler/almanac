import { FLOWS, LEVELS, LOG_DAYS_BACK, SYMPTOMS } from '../../public/js/config.js';
import { isDate } from '../../public/js/dates.js';
import { query } from '../lib/db.mjs';
import { earliestLogDay, latestDay } from '../lib/days.mjs';
import { handle, json, readBody, UserError } from '../lib/http.mjs';
import { requireLogin } from '../lib/session.mjs';

export const config = { path: '/api/log' };

const oneOf = (pairs) => (value) => pairs.some(([key]) => key === value);

/** What the page calls each field, the column it's saved in, and what it may hold. */
const FIELDS = {
  flow: { column: 'flow', valid: oneOf(FLOWS) },
  hadSex: { column: 'had_sex', valid: (value) => typeof value === 'boolean' },
  mood: { column: 'mood', valid: oneOf(LEVELS) },
  energy: { column: 'energy', valid: oneOf(LEVELS) },
  symptoms: {
    column: 'symptoms',
    valid: (value) => Array.isArray(value) && value.every(oneOf(SYMPTOMS)) && new Set(value).size === value.length,
  },
};

const SELECT = `SELECT ${Object.entries(FIELDS)
  .map(([name, { column }]) => `${column} AS "${name}"`)
  .join(', ')} FROM daily_logs WHERE day = $1`;

/** Any past day can be read. Only today and the last LOG_DAYS_BACK days can be changed. */
function checkDay(day, { changing = false } = {}) {
  if (!isDate(day)) throw new UserError('Pick a date.');
  if (day > latestDay()) throw new UserError('Pick today or an earlier date.');
  if (changing && day < earliestLogDay(LOG_DAYS_BACK)) {
    throw new UserError(`You can change the last ${LOG_DAYS_BACK} days.`);
  }
  return day;
}

const read = async (day) => (await query(SELECT, [day]))[0] ?? {};

export default handle(async (request) => {
  await requireLogin(request);

  if (request.method === 'GET') {
    const params = new URL(request.url).searchParams;
    // Every mood and energy entry, for patterns.
    if (params.has('patterns')) {
      const logs = await query(
        `SELECT to_char(day, 'YYYY-MM-DD') AS day, mood, energy FROM daily_logs
         WHERE mood IS NOT NULL OR energy IS NOT NULL ORDER BY day`,
      );
      return json({ logs });
    }
    const day = checkDay(params.get('day'));
    return json({ log: await read(day) });
  }
  if (request.method !== 'POST') throw new UserError('Not found.', 404);

  const { day, field, value } = await readBody(request);
  checkDay(day, { changing: true });
  if (!Object.hasOwn(FIELDS, field)) throw new UserError('Not found.', 404);
  const { column, valid } = FIELDS[field];
  if (!valid(value)) throw new UserError('That choice isn’t one Almanac knows.');

  // `column` comes from FIELDS above, never from the request.
  await query(
    `INSERT INTO daily_logs (day, ${column}) VALUES ($1, $2)
     ON CONFLICT (day) DO UPDATE SET ${column} = excluded.${column}, updated_at = now()`,
    [day, value],
  );
  return json({ log: await read(day) });
});
