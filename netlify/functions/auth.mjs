import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import { query, transaction } from '../lib/db.mjs';
import { handle, json, makeCookie, readBody, readCookie, UserError } from '../lib/http.mjs';
import { hash, matches, newRecoveryCode, newToken, normalizeCode } from '../lib/secrets.mjs';
import { endSession, isLoggedIn, startSession } from '../lib/session.mjs';

export const config = { path: '/api/auth/:action' };

const CHALLENGE_COOKIE = 'almanac_challenge';
const CHALLENGE_MINUTES = 5;
const MIN_SETUP_CODE_LENGTH = 16;

const isSetUp = async (run = query) => (await run('SELECT 1 FROM passkeys LIMIT 1')).length === 1;

async function saveChallenge(challenge, purpose) {
  const token = newToken();
  await query('DELETE FROM challenges WHERE expires_at < now()');
  await query(
    `INSERT INTO challenges (token_hash, challenge, purpose, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(mins => $4))`,
    [hash(token), challenge, purpose, CHALLENGE_MINUTES],
  );
  return makeCookie(CHALLENGE_COOKIE, token, CHALLENGE_MINUTES * 60);
}

/** Deletes the challenge as it reads it, so each one works once. */
async function takeChallenge(request, purposes) {
  const token = readCookie(request, CHALLENGE_COOKIE) ?? '';
  const [row] = await query(
    `DELETE FROM challenges WHERE token_hash = $1 AND expires_at > now() AND purpose = ANY($2)
     RETURNING challenge, purpose`,
    [hash(token), purposes],
  );
  if (!row) throw new UserError('That took too long. Try again.');
  return row;
}

const clearChallenge = makeCookie(CHALLENGE_COOKIE, '', 0);

/** Checks the code that allows a new passkey, and says which kind it was. */
async function checkCode({ setupCode, recoveryCode }) {
  if (!(await isSetUp())) {
    const expected = process.env.SETUP_CODE ?? '';
    if (expected.length < MIN_SETUP_CODE_LENGTH) {
      throw new UserError(`Add a SETUP_CODE of ${MIN_SETUP_CODE_LENGTH} or more characters in Netlify, then redeploy.`, 503);
    }
    if (!matches(String(setupCode ?? '').trim(), hash(expected))) throw new UserError('That setup code is not right.', 403);
    return 'setup';
  }
  const [saved] = await query('SELECT code_hash FROM recovery');
  if (!saved || !matches(normalizeCode(recoveryCode), saved.code_hash)) {
    throw new UserError('That recovery code is not right.', 403);
  }
  return 'recovery';
}

async function registerOptions(request) {
  const purpose = await checkCode(await readBody(request));
  const options = await generateRegistrationOptions({
    rpName: 'Almanac',
    rpID: new URL(request.url).hostname,
    userName: 'Almanac',
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  });
  return json(options, { cookies: [await saveChallenge(options.challenge, purpose)] });
}

async function registerVerify(request) {
  const { response } = await readBody(request);
  const { challenge, purpose } = await takeChallenge(request, ['setup', 'recovery']);
  const { origin, hostname } = new URL(request.url);
  const { verified, registrationInfo } = await verifyRegistrationResponse({
    response,
    expectedChallenge: challenge,
    expectedOrigin: origin,
    expectedRPID: hostname,
  }).catch(() => ({ verified: false }));
  if (!verified) throw new UserError('That passkey could not be checked. Try again.');

  const { credential } = registrationInfo;
  const recoveryCode = newRecoveryCode();
  const cookie = await transaction(async (run) => {
    if (purpose === 'setup' && (await isSetUp(run))) {
      throw new UserError('Almanac is already set up. Log in instead.', 409);
    }
    // Recovering means the old device may be lost, so its access ends here.
    await run('DELETE FROM passkeys');
    await run('DELETE FROM sessions');
    await run("DELETE FROM challenges WHERE purpose <> 'login'");
    await run('INSERT INTO passkeys (id, public_key, counter, transports) VALUES ($1, $2, $3, $4)', [
      credential.id,
      Buffer.from(credential.publicKey).toString('base64url'),
      credential.counter,
      credential.transports ?? [],
    ]);
    await run(
      `INSERT INTO recovery (code_hash) VALUES ($1)
       ON CONFLICT (only_row) DO UPDATE SET code_hash = excluded.code_hash`,
      [hash(normalizeCode(recoveryCode))],
    );
    return startSession(run);
  });
  return json({ recoveryCode }, { cookies: [cookie, clearChallenge] });
}

async function loginOptions(request) {
  const options = await generateAuthenticationOptions({
    rpID: new URL(request.url).hostname,
    userVerification: 'required',
  });
  return json(options, { cookies: [await saveChallenge(options.challenge, 'login')] });
}

async function loginVerify(request) {
  const { response } = await readBody(request);
  const { challenge } = await takeChallenge(request, ['login']);
  const [passkey] = await query('SELECT id, public_key, counter, transports FROM passkeys WHERE id = $1', [
    String(response?.id ?? ''),
  ]);
  if (!passkey) throw new UserError('Almanac does not recognize that passkey.', 403);

  const { origin, hostname } = new URL(request.url);
  const { verified, authenticationInfo } = await verifyAuthenticationResponse({
    response,
    expectedChallenge: challenge,
    expectedOrigin: origin,
    expectedRPID: hostname,
    credential: {
      id: passkey.id,
      publicKey: new Uint8Array(Buffer.from(passkey.public_key, 'base64url')),
      counter: Number(passkey.counter),
      transports: passkey.transports,
    },
  }).catch(() => ({ verified: false }));
  if (!verified) throw new UserError('That passkey could not be checked. Try again.', 403);

  await query('UPDATE passkeys SET counter = $1 WHERE id = $2', [authenticationInfo.newCounter, passkey.id]);
  return json({ ok: true }, { cookies: [await startSession(), clearChallenge] });
}

const routes = {
  'GET status': async (request) => json({ setUp: await isSetUp(), loggedIn: await isLoggedIn(request) }),
  'POST register-options': registerOptions,
  'POST register-verify': registerVerify,
  'POST login-options': loginOptions,
  'POST login-verify': loginVerify,
  'POST logout': async (request) => json({ ok: true }, { cookies: [await endSession(request)] }),
};

export default handle(async (request) => {
  const action = new URL(request.url).pathname.split('/').pop();
  const route = routes[`${request.method} ${action}`];
  if (!route) throw new UserError('Not found.', 404);
  return route(request);
});
