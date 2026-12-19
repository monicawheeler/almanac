import { query } from '../lib/db.mjs';
import { handle, json, readBody, UserError } from '../lib/http.mjs';
import { publicKey, sendToAll } from '../lib/push.mjs';
import { requireLogin } from '../lib/session.mjs';

export const config = { path: '/api/push/:action' };

const isText = (value) => typeof value === 'string' && value.length > 0 && value.length < 2000;

function readSubscription(body) {
  const { endpoint, keys } = body.subscription ?? {};
  if (!isText(endpoint) || !endpoint.startsWith('https://') || !isText(keys?.p256dh) || !isText(keys?.auth)) {
    throw new UserError('That notification address isn’t valid.');
  }
  return { endpoint, keys };
}

const routes = {
  'GET key': async () => json({ key: publicKey() }),

  async 'POST subscribe'(request) {
    const { endpoint, keys } = readSubscription(await readBody(request));
    await query(
      `INSERT INTO push_subscriptions (endpoint, p256dh, auth) VALUES ($1, $2, $3)
       ON CONFLICT (endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth`,
      [endpoint, keys.p256dh, keys.auth],
    );
    return json({ ok: true });
  },

  async 'POST unsubscribe'(request) {
    const { endpoint } = await readBody(request);
    if (isText(endpoint)) await query('DELETE FROM push_subscriptions WHERE endpoint = $1', [endpoint]);
    return json({ ok: true });
  },

  async 'POST test'() {
    const { sent, devices } = await sendToAll('This is a test reminder from Almanac.');
    if (!devices) throw new UserError('No device has reminders turned on. Turn them on, then try again.', 409);
    if (!sent) throw new UserError('Almanac couldn’t reach your device. Turn reminders off and on again, then try again.', 502);
    return json({ sent });
  },
};

export default handle(async (request) => {
  await requireLogin(request);
  const action = new URL(request.url).pathname.split('/').pop();
  const route = routes[`${request.method} ${action}`];
  if (!route) throw new UserError('Not found.', 404);
  return route(request);
});
