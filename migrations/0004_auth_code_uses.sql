-- A Google authorization code is single use. The sign-in callback claims the
-- code's hash once the token exchange succeeded, before any account or session
-- row is written, so a duplicate submit (a double tap, a reload of the callback
-- URL) is refused instead of creating a second session. Google's codes expire in
-- minutes, so an old row is harmless and needs no cleanup.
CREATE TABLE IF NOT EXISTS auth_code_uses (code_hash TEXT PRIMARY KEY, used_at INTEGER NOT NULL);
