-- Extracted from ensureV7() in the supplied Worker v1 source.
-- Additive and idempotent. Verify live D1 and back up before applying.
CREATE TABLE IF NOT EXISTS v7_view_events (
  film_key TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  bucket INTEGER NOT NULL,
  viewed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(film_key, visitor_hash, bucket)
);
CREATE INDEX IF NOT EXISTS idx_v7_view_time ON v7_view_events(viewed_at);

CREATE TABLE IF NOT EXISTS v7_search_events (
  q_norm TEXT NOT NULL,
  q_display TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  bucket INTEGER NOT NULL,
  searched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(q_norm, visitor_hash, bucket)
);
CREATE INDEX IF NOT EXISTS idx_v7_search_time ON v7_search_events(searched_at);

CREATE TABLE IF NOT EXISTS v7_site_ratings (
  film_key TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(film_key, visitor_hash)
);

CREATE TABLE IF NOT EXISTS v7_external_ratings (
  film_key TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('imdb', 'letterboxd')),
  avg_rating REAL,
  scale_max REAL NOT NULL,
  vote_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(film_key, provider)
);

CREATE TABLE IF NOT EXISTS v7_rating_summary (
  film_key TEXT PRIMARY KEY,
  avg REAL,
  total_count INTEGER NOT NULL DEFAULT 0,
  detail_json TEXT,
  computed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS v7_film_media (
  film_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('banner', 'video')),
  url TEXT NOT NULL,
  embed_url TEXT,
  provider TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(film_key, kind, url)
);
