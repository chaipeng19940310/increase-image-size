-- Keep the old columns writable until all Workers have rolled forward.
ALTER TABLE shipsite_contact_messages ADD COLUMN path TEXT;
ALTER TABLE shipsite_contact_messages ADD COLUMN payload TEXT;
UPDATE shipsite_contact_messages SET
  id='msg_' || lower(hex(randomblob(8))), path='/contact/',
  payload=json_object('name','','email',email,'message',message),
  created_at=strftime('%Y-%m-%dT%H:%M:%fZ',created_at,'unixepoch');

CREATE TRIGGER contact_inbox_legacy_insert AFTER INSERT ON shipsite_contact_messages
WHEN NEW.payload IS NULL BEGIN
  UPDATE shipsite_contact_messages SET
    id='msg_' || lower(hex(randomblob(8))), path='/contact/',
    payload=json_object('name','','email',NEW.email,'message',NEW.message),
    created_at=strftime('%Y-%m-%dT%H:%M:%fZ',NEW.created_at,'unixepoch')
  WHERE id=NEW.id;
END;
