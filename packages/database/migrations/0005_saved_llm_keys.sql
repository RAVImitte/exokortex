-- One user can save several keys. Exactly one of them can be active.
-- SQLite cannot drop UNIQUE (user_id), so the table is rebuilt.
CREATE TABLE llm_configs_next (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  base_url TEXT NOT NULL,
  model TEXT NOT NULL,
  encrypted_api_key TEXT NOT NULL,
  key_hint TEXT,
  is_active INTEGER NOT NULL DEFAULT 0,
  key_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

INSERT INTO llm_configs_next
  (id, user_id, provider, base_url, model, encrypted_api_key, key_hint, is_active, key_version, created_at, updated_at)
SELECT id, user_id, provider, base_url, model, encrypted_api_key, NULL, 1, key_version, created_at, updated_at
FROM llm_configs;

DROP TABLE llm_configs;
ALTER TABLE llm_configs_next RENAME TO llm_configs;

CREATE INDEX llm_configs_user_idx ON llm_configs (user_id, created_at);
CREATE UNIQUE INDEX llm_configs_active_idx ON llm_configs (user_id) WHERE is_active = 1;
