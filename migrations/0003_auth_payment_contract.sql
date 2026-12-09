-- Contract-compatible browser sessions. Existing sessions/accounts rows remain readable
-- during the transition; new Google callbacks write this table.
CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_sub TEXT NOT NULL,
  user_email TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_shipsitesessions_sub ON shipsite_sessions(user_sub);

ALTER TABLE accounts ADD COLUMN email TEXT;
ALTER TABLE accounts ADD COLUMN name TEXT;
ALTER TABLE accounts ADD COLUMN picture TEXT;

-- A provider event is recorded only after its entitlement changes succeed. A
-- retry after a failure can therefore still apply; a delivered duplicate is a no-op.
CREATE TABLE IF NOT EXISTS payment_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);
