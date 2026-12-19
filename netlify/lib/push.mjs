import { sendNotification, setVapidDetails } from 'web-push';
import { REMINDER_TEXT } from '../../public/js/config.js';
import { query } from './db.mjs';
import { UserError } from './http.mjs';

/** The keys come from Netlify environment variables. See the README. */
export function publicKey() {
  const key = process.env.VAPID_PUBLIC_KEY;
  if (!key || !process.env.VAPID_PRIVATE_KEY) {
    throw new UserError('Add VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in Netlify, then redeploy.', 503);
  }
  return key;
}

function configure() {
  // Apple and Google ask for a contact; the site's own address works.
  const subject = process.env.VAPID_SUBJECT ?? process.env.URL ?? 'https://almanac-monica.netlify.app';
  setVapidDetails(subject, publicKey(), process.env.VAPID_PRIVATE_KEY);
}

/** Sends to every device with reminders on, and says how many it reached. Devices that have gone away are removed. */
export async function sendToAll(body = REMINDER_TEXT, send = sendNotification) {
  configure();
  const subscriptions = await query('SELECT endpoint, p256dh, auth FROM push_subscriptions');
  const payload = JSON.stringify({ title: 'Almanac', body });
  let sent = 0;
  for (const { endpoint, p256dh, auth } of subscriptions) {
    try {
      await send({ endpoint, keys: { p256dh, auth } }, payload, { TTL: 12 * 60 * 60, urgency: 'normal' });
      sent += 1;
    } catch (error) {
      if (error.statusCode === 404 || error.statusCode === 410) {
        await query('DELETE FROM push_subscriptions WHERE endpoint = $1', [endpoint]);
      } else {
        console.error('Push failed', error.statusCode ?? error.message);
      }
    }
  }
  return { sent, devices: subscriptions.length };
}
