-- SIM_SHARE_SHORTLINK_20261206: one row per shared simulation result. Never updated, never expired.
CREATE TABLE IF NOT EXISTS shares (
  id TEXT PRIMARY KEY,
  sport TEXT NOT NULL,
  kind TEXT NOT NULL,
  body BLOB NOT NULL,
  created_at TEXT NOT NULL
);
