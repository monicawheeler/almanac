-- Where to send notifications. One row per device that turned reminders on.
CREATE TABLE push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Reminders already sent, so each one goes out once.
-- `ref` is the predicted start for "period coming", or the day sent for "mark the end".
CREATE TABLE reminders_sent (
  kind TEXT NOT NULL CHECK (kind IN ('coming', 'end')),
  ref DATE NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, ref)
);
