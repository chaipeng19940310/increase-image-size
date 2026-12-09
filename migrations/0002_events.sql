-- Shipsite starter: the first-party events store (measurement contract,
-- owner-accounts.md "Analytics"). POST /api/_site/events writes every funnel
-- event the browser reports (page_view, tool_start, result, export,
-- task_error, paywall_shown, cta_click, first_paid_use) here with evt_ ids;
-- purchase, refund, checkout_started and checkout_completed are refused from
-- the browser with a 400 and written only by the Worker's own payment code
-- with evs_ ids. Rows older than 90 days are deleted on write.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL,
  sid TEXT
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at ON shipsite_events (occurred_at);
