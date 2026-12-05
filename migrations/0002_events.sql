-- The site's event record (owner-accounts.md, Events): one row per reported
-- event, written by POST /api/_site/events. The site measures in aggregate
-- mode (runtimePrivacy.analytics in lib/site-config.json), so sid stays ''
-- here; the "session" mode would fill it with the visit id after consent.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '',
  props TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL,
  sid TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS shipsite_events_occurred_at ON shipsite_events (occurred_at);
