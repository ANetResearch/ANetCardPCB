-- ANet Card waiting list: database schema (SQLite dialect; used unchanged by Cloudflare D1 and node:sqlite).
-- All times are Unix epoch milliseconds (UTC). The statements are idempotent and may be run on every start.

-- One row per address that is pending or confirmed. A row is deleted when the person leaves;
-- the proof of consent and of withdrawal stays in consent_log, keyed by the address hash only.
CREATE TABLE IF NOT EXISTS subscribers (
  id              INTEGER PRIMARY KEY,
  email_hash      TEXT    NOT NULL UNIQUE,  -- HMAC-SHA-256(HASH_KEY, normalised address), hex
  email           TEXT    NOT NULL,         -- normalised address, needed to send mail
  status          TEXT    NOT NULL CHECK (status IN ('pending', 'confirmed')),
  language        TEXT    NOT NULL,         -- a language of the page; checked in core.mjs (LANGS), so that a new one needs no new table
  colour          TEXT,                     -- cream | two-tone | lilac-grey | smoke | NULL
  consent_version TEXT    NOT NULL,         -- version of the consent text shown on the form
  source          TEXT,                     -- path of the page that carried the form
  joined_at       INTEGER NOT NULL,         -- time of the (latest) sign-up request
  confirmed_at    INTEGER                   -- time the confirmation link was opened
);
CREATE INDEX IF NOT EXISTS subscribers_status_joined ON subscribers (status, joined_at);

-- Confirmation and leave tokens. Only SHA-256 hashes of the random 128-bit tokens are stored.
-- A confirmation token carries the consent data of the request that created it; opening that link confirms exactly
-- what was asked for then, even if somebody else sent the same address again in between.
-- When a person leaves, the leave tokens are kept as 'spent' without a subscriber, so that a second click on
-- an old link still answers "you have left" instead of "unknown link". They are deleted when they expire.
CREATE TABLE IF NOT EXISTS tokens (
  hash          TEXT    PRIMARY KEY,        -- SHA-256(token), hex
  subscriber_id INTEGER,                    -- subscribers.id; NULL once spent
  purpose       TEXT    NOT NULL CHECK (purpose IN ('confirm', 'leave', 'spent')),
  created_at    INTEGER NOT NULL,
  expires_at    INTEGER NOT NULL,
  language        TEXT,                     -- confirm tokens: consent data of their request
  colour          TEXT,
  consent_version TEXT,
  source          TEXT,
  requested_at    INTEGER
);
CREATE INDEX IF NOT EXISTS tokens_subscriber ON tokens (subscriber_id);
CREATE INDEX IF NOT EXISTS tokens_expires ON tokens (expires_at);

-- Append-only record of consent ('confirmed') and of withdrawal ('left'), kept for RETAIN_PROOF_DAYS
-- after the address has left. It holds no address, only its keyed hash. A 'left' row with source 'retention' was
-- written by the clean-up when the retention period of a confirmed address ended.
CREATE TABLE IF NOT EXISTS consent_log (
  id              INTEGER PRIMARY KEY,
  email_hash      TEXT    NOT NULL,
  event           TEXT    NOT NULL CHECK (event IN ('confirmed', 'left')),
  at              INTEGER NOT NULL,
  requested_at    INTEGER,
  consent_version TEXT,
  language        TEXT,
  source          TEXT
);
CREATE INDEX IF NOT EXISTS consent_log_hash ON consent_log (email_hash);
CREATE INDEX IF NOT EXISTS consent_log_at ON consent_log (at);

-- Thank-you mails per mailbox (keyed hash of the canonical mailbox: no "+tag", Gmail without dots), kept apart
-- from the address row so that removing an unwanted sign-up does not reset the count. suppressed_until: no
-- thank-you mail to this mailbox before then (set when a never-confirmed address is removed or erased).
-- Deleted PENDING_DAYS after the last mail, once any suppression has ended.
CREATE TABLE IF NOT EXISTS mailboxes (
  hash             TEXT    PRIMARY KEY,     -- HMAC-SHA-256(HASH_KEY, canonical mailbox), hex
  mails            INTEGER NOT NULL DEFAULT 0,
  last_mail_at     INTEGER,
  suppressed_until INTEGER
) WITHOUT ROWID;

-- Fixed-window counters for rate limits. Keys contain hashes only, never addresses or network addresses.
CREATE TABLE IF NOT EXISTS rate (
  k TEXT    NOT NULL,
  w INTEGER NOT NULL,                       -- window start
  n INTEGER NOT NULL,
  PRIMARY KEY (k, w)
) WITHOUT ROWID;

-- One random salt per UTC day for hashing network addresses. Salts older than yesterday are deleted,
-- so yesterday's network hashes cannot be recomputed by anybody, including the operator.
CREATE TABLE IF NOT EXISTS salts (
  day  TEXT PRIMARY KEY,                    -- YYYY-MM-DD (UTC)
  salt TEXT NOT NULL
);
