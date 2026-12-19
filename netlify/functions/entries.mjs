import { isDate } from '../../public/js/dates.js';
import { checkPeriods } from '../../public/js/periods.js';
import { query, transaction } from '../lib/db.mjs';
import { latestDay } from '../lib/days.mjs';
import { handle, json, readBody, UserError } from '../lib/http.mjs';
import { requireLogin } from '../lib/session.mjs';

export const config = { path: '/api/entries' };

// Dates leave the database as YYYY-MM-DD text, so no time zone can shift them.
const COLUMNS = `id, to_char(started_on, 'YYYY-MM-DD') AS start, to_char(ended_on, 'YYYY-MM-DD') AS "end"`;

const listPeriods = (run = query) => run(`SELECT ${COLUMNS} FROM periods ORDER BY started_on`);

const date = (value) => {
  if (!isDate(value)) throw new UserError('Pick a date.');
  return value;
};

/** Each action returns the periods as they would be after it, plus the SQL that makes it so. */
const actions = {
  start(periods, body) {
    const start = date(body.date);
    return [[...periods, { start, end: null }], ['INSERT INTO periods (started_on) VALUES ($1)', [start]]];
  },

  end(periods, body) {
    const end = date(body.date);
    const open = periods.find((period) => !period.end);
    if (!open) throw new UserError('No period is in progress.', 409);
    if (end < open.start) throw new UserError('Pick a date on or after the day it started.', 409);
    const next = periods.map((period) => (period === open ? { ...period, end } : period));
    return [next, ['UPDATE periods SET ended_on = $1 WHERE id = $2', [end, open.id]]];
  },

  /** Takes back a start marked by mistake. */
  undoStart(periods) {
    const open = periods.find((period) => !period.end);
    if (!open) throw new UserError('No period is in progress.', 409);
    return [periods.filter((period) => period !== open), ['DELETE FROM periods WHERE id = $1', [open.id]]];
  },

  /** Adds a finished period from the past. */
  add(periods, body) {
    const start = date(body.start);
    const end = date(body.end);
    return [
      [...periods, { start, end }],
      ['INSERT INTO periods (started_on, ended_on) VALUES ($1, $2)', [start, end]],
    ];
  },

  edit(periods, body) {
    const target = findFinished(periods, body.id);
    const start = date(body.start);
    const end = date(body.end);
    const next = periods.map((period) => (period === target ? { ...period, start, end } : period));
    return [next, ['UPDATE periods SET started_on = $1, ended_on = $2 WHERE id = $3', [start, end, target.id]]];
  },

  delete(periods, body) {
    const target = findFinished(periods, body.id);
    return [periods.filter((period) => period !== target), ['DELETE FROM periods WHERE id = $1', [target.id]]];
  },
};

function findFinished(periods, id) {
  const target = periods.find((period) => period.id === id);
  if (!target) throw new UserError('That period no longer exists. Reload the page.', 404);
  if (!target.end) throw new UserError('Use the Today screen to change a period in progress.', 409);
  return target;
}

export default handle(async (request) => {
  await requireLogin(request);
  if (request.method === 'GET') return json({ periods: await listPeriods() });
  if (request.method !== 'POST') throw new UserError('Not found.', 404);

  const body = await readBody(request);
  if (!Object.hasOwn(actions, body.action)) throw new UserError('Not found.', 404);
  const periods = await transaction(async (run) => {
    const [next, [sql, params]] = actions[body.action](await listPeriods(run), body);
    const problem = checkPeriods(next, latestDay());
    if (problem) throw new UserError(problem, 409);
    await run(sql, params);
    return listPeriods(run);
  });
  return json({ periods });
});
