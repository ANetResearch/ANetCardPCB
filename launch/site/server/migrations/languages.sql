-- The table of addresses takes every language of the page: until 25 December 2026 it had a check with three of them, and SQLite cannot change
-- a check, so the table is written anew. The language is checked in one place, core.mjs (LANGS).
--
-- node.mjs runs this by itself, in one transaction, when it finds the old table. On Cloudflare D1, once, before the new worker is deployed:
--   wrangler d1 execute anet-list --remote --file=migrations/languages.sql
CREATE TABLE subscribers_new (
  id              INTEGER PRIMARY KEY,
  email_hash      TEXT    NOT NULL UNIQUE,
  email           TEXT    NOT NULL,
  status          TEXT    NOT NULL CHECK (status IN ('pending', 'confirmed')),
  language        TEXT    NOT NULL,
  colour          TEXT,
  consent_version TEXT    NOT NULL,
  source          TEXT,
  joined_at       INTEGER NOT NULL,
  confirmed_at    INTEGER
);
INSERT INTO subscribers_new (id, email_hash, email, status, language, colour, consent_version, source, joined_at, confirmed_at)
  SELECT id, email_hash, email, status, language, colour, consent_version, source, joined_at, confirmed_at FROM subscribers;
DROP TABLE subscribers;
ALTER TABLE subscribers_new RENAME TO subscribers;
CREATE INDEX IF NOT EXISTS subscribers_status_joined ON subscribers (status, joined_at);
