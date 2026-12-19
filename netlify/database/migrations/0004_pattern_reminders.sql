-- Adds the mood pattern reminder. `ref` is the day it was sent.
ALTER TABLE reminders_sent DROP CONSTRAINT reminders_sent_kind_check;
ALTER TABLE reminders_sent ADD CONSTRAINT reminders_sent_kind_check CHECK (kind IN ('coming', 'end', 'pattern'));
