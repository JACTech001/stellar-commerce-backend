-- Shared, database-backed fixed-window rate limits for public payment endpoints.
CREATE TABLE IF NOT EXISTS api_rate_limits (
  bucket_key CHAR(64) NOT NULL
    CHECK (bucket_key ~ '^[0-9a-f]{64}$'),
  window_started_at TIMESTAMPTZ NOT NULL,
  request_count INTEGER NOT NULL CHECK (request_count > 0),
  PRIMARY KEY (bucket_key, window_started_at)
);

CREATE INDEX IF NOT EXISTS api_rate_limits_window_started_at_idx
  ON api_rate_limits (window_started_at);
