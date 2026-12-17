import { query } from './db.mjs';
import { makeCookie, readCookie, UserError } from './http.mjs';
import { hash, newToken } from './secrets.mjs';

const COOKIE = 'almanac_session';
const DAYS = 30;

/** Creates a session and returns its cookie. Pass a transaction's `run` to join it. */
export async function startSession(run = query) {
  const token = newToken();
  await run('DELETE FROM sessions WHERE expires_at < now()');
  await run('INSERT INTO sessions (token_hash, expires_at) VALUES ($1, now() + make_interval(days => $2))', [
    hash(token),
    DAYS,
  ]);
  return makeCookie(COOKIE, token, DAYS * 24 * 60 * 60);
}

export async function isLoggedIn(request) {
  const token = readCookie(request, COOKIE);
  if (!token) return false;
  const rows = await query('SELECT 1 FROM sessions WHERE token_hash = $1 AND expires_at > now()', [hash(token)]);
  return rows.length === 1;
}

export async function requireLogin(request) {
  if (!(await isLoggedIn(request))) throw new UserError('Log in to continue.', 401);
}

export async function endSession(request) {
  const token = readCookie(request, COOKIE);
  if (token) await query('DELETE FROM sessions WHERE token_hash = $1', [hash(token)]);
  return makeCookie(COOKIE, '', 0);
}
