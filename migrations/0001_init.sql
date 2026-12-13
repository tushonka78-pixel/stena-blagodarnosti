CREATE TABLE IF NOT EXISTS thanks (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL CHECK(length(text) BETWEEN 1 AND 200),
  nick TEXT CHECK(nick IS NULL OR length(nick) <= 30),
  link TEXT CHECK(link IS NULL OR length(link) <= 300),
  forever INTEGER NOT NULL DEFAULT 0 CHECK(forever IN (0, 1)),
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  hearts INTEGER NOT NULL DEFAULT 0 CHECK(hearts >= 0)
);

CREATE INDEX IF NOT EXISTS idx_thanks_created ON thanks(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_thanks_hearts ON thanks(hearts DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_thanks_expires ON thanks(expires_at);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_expires ON rate_limits(expires_at);