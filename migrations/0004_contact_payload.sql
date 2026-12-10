-- Contact messages move to the payload schema QA and the owner's inbox read:
-- one row per message with id "msg_"+16hex, the page path and a JSON payload
-- carrying name, email and message. Old rows are converted, not dropped.
CREATE TABLE IF NOT EXISTS shipsite_contact_messages_v4 (id TEXT PRIMARY KEY, request_id TEXT UNIQUE, path TEXT NOT NULL, payload TEXT NOT NULL, created_at INTEGER NOT NULL);
INSERT OR IGNORE INTO shipsite_contact_messages_v4(id, request_id, path, payload, created_at)
  SELECT id, request_id, '/contact/', json_object('email', email, 'message', message), created_at
  FROM shipsite_contact_messages;
DROP TABLE shipsite_contact_messages;
ALTER TABLE shipsite_contact_messages_v4 RENAME TO shipsite_contact_messages;
