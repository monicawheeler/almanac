// Runs on a schedule set in netlify.toml. Netlify schedules run in UTC, so this runs at
// both 13:00 and 14:00 UTC and only sends when it's the reminder hour where you live.
// That keeps the time right through daylight saving time.

import { REMINDER_HOUR } from '../../public/js/config.js';
import { dueReminders } from '../../public/js/reminders.js';
import { query } from '../lib/db.mjs';
import { localNow } from '../lib/clock.mjs';
import { sendToAll } from '../lib/push.mjs';

export async function runReminders({ day, hour }, send) {
  if (hour !== REMINDER_HOUR) return [];
  const periods = await query(
    `SELECT to_char(started_on, 'YYYY-MM-DD') AS start, to_char(ended_on, 'YYYY-MM-DD') AS "end" FROM periods`,
  );
  const sent = [];
  for (const { kind, ref } of dueReminders(periods, day)) {
    // Recording it first means a second run the same morning can't send it again.
    const [claimed] = await query(
      'INSERT INTO reminders_sent (kind, ref) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING kind',
      [kind, ref],
    );
    if (!claimed) continue;
    await sendToAll(undefined, send);
    sent.push(kind);
  }
  return sent;
}

export default async () => {
  const sent = await runReminders(localNow());
  console.log(sent.length ? `Sent: ${sent.join(', ')}` : 'Nothing due.');
};
