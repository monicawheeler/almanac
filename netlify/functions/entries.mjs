import { addDays, isDate } from '../../public/js/dates.js';
import { query, transaction } from '../lib/db.mjs';
import { handle, json, readBody, UserError } from '../lib/http.mjs';
import { requireLogin } from '../lib/session.mjs';

export const config = { path: '/api/entries' };

// Dates leave the database as YYYY-MM-DD text, so no time zone can shift them.
const COLUMNS = `id, to_char(started_on, 'YYYY-MM-DD') AS start, to_char(ended_on, 'YYYY-MM-DD') AS "end"`;

const listPeriods = (run = query) => run(`SELECT ${COLUMNS} FROM periods ORDER BY started_on`);

function checkDate(date) {
  if (!isDate(date)) throw new UserError('Pick a date.');
  // The phone knows its own date and the server does not. Somewhere on Earth it may already be tomorrow in UTC.
  const latest = addDays(new Date().toISOString().slice(0, 10), 1);
  if (date > latest) throw new UserError('Pick today or an earlier date.');
  return date;
}

const actions = {
  async start(run, body) {
    const date = checkDate(body.date);
    const last = (await listPeriods(run)).at(-1);
    if (last && !last.end) throw new UserError('Mark the end of your current period first.', 409);
    if (last && date <= last.end) throw new UserError('Pick a date after your last period ended.', 409);
    await run('INSERT INTO periods (started_on) VALUES ($1)', [date]);
  },

  async end(run, body) {
    const date = checkDate(body.date);
    const open = (await listPeriods(run)).find((period) => !period.end);
    if (!open) throw new UserError('No period is in progress.', 409);
    if (date < open.start) throw new UserError('Pick a date on or after the day it started.', 409);
    await run('UPDATE periods SET ended_on = $1 WHERE id = $2', [date, open.id]);
  },

  /** Takes back a start marked by mistake. Finished periods are left alone. */
  async undoStart(run) {
    const removed = await run('DELETE FROM periods WHERE ended_on IS NULL RETURNING id');
    if (!removed.length) throw new UserError('No period is in progress.', 409);
  },
};

export default handle(async (request) => {
  await requireLogin(request);
  if (request.method === 'GET') return json({ periods: await listPeriods() });
  if (request.method !== 'POST') throw new UserError('Not found.', 404);

  const body = await readBody(request);
  if (!Object.hasOwn(actions, body.action)) throw new UserError('Not found.', 404);
  const periods = await transaction(async (run) => {
    await actions[body.action](run, body);
    return listPeriods(run);
  });
  return json({ periods });
});
