-- Keep the existing application document format, metadata and revision keys.
-- D1 owns the database and its free-tier storage quota.
CREATE TABLE IF NOT EXISTS storage_objects (
  key TEXT PRIMARY KEY COLLATE BINARY,
  body TEXT NOT NULL CHECK (json_valid(body)),
  etag TEXT NOT NULL,
  uploaded TEXT NOT NULL,
  custom_metadata TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(custom_metadata)),
  size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0)
);
