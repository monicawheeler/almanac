-- Single-user app: there is one owner, so no table needs a user id.

CREATE TABLE passkeys (
  id TEXT PRIMARY KEY,
  public_key TEXT NOT NULL,
  counter BIGINT NOT NULL DEFAULT 0,
  transports TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Holds one row: the hash of the current recovery code.
CREATE TABLE recovery (
  only_row BOOLEAN PRIMARY KEY DEFAULT true CHECK (only_row),
  code_hash TEXT NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);

-- Short-lived, single-use passkey challenges.
CREATE TABLE challenges (
  token_hash TEXT PRIMARY KEY,
  challenge TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('setup', 'recovery', 'login')),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE periods (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  started_on DATE NOT NULL UNIQUE,
  ended_on DATE,
  CHECK (ended_on >= started_on)
);

-- Only one period can be in progress at a time.
CREATE UNIQUE INDEX periods_one_open ON periods ((true)) WHERE ended_on IS NULL;
