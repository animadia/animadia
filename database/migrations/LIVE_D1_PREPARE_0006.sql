-- AnimaSipar: live D1 compatibility preflight for the inspected production database.
-- RUN ONCE ONLY on the existing database f57550ac-a369-4c0e-9ff5-4c1a602f380c,
-- before 0006_legacy_v6.sql. Do NOT run on a fresh database or after v6 is complete.
--
-- The live database already has several v6-named tables from an earlier schema
-- generation. CREATE TABLE IF NOT EXISTS will preserve them, so this preflight
-- adds the v6 contract columns that are missing while retaining legacy columns.
-- It does not rename, drop, or replace any table or row.

-- film_view_events: preserve visitor identity and dedupe each legacy row.
ALTER TABLE film_view_events ADD COLUMN visitor_key_hash TEXT;
ALTER TABLE film_view_events ADD COLUMN dedupe_bucket TEXT;
ALTER TABLE film_view_events ADD COLUMN referrer_group TEXT;
UPDATE film_view_events
SET visitor_key_hash = visitor_hash
WHERE visitor_key_hash IS NULL;
UPDATE film_view_events
SET dedupe_bucket = 'legacy:' || view_id
WHERE dedupe_bucket IS NULL;

-- film_popularity_windows: add v6 field names and copy their legacy equivalents.
ALTER TABLE film_popularity_windows ADD COLUMN unique_viewers INTEGER NOT NULL DEFAULT 0;
ALTER TABLE film_popularity_windows ADD COLUMN computed_at TEXT;
UPDATE film_popularity_windows
SET unique_viewers = unique_visitor_count
WHERE unique_viewers = 0;
UPDATE film_popularity_windows
SET computed_at = calculated_at
WHERE computed_at IS NULL;

-- search_query_events: preserve the older primary key and add v6-compatible aliases.
ALTER TABLE search_query_events ADD COLUMN search_event_id TEXT;
ALTER TABLE search_query_events ADD COLUMN visitor_key_hash TEXT;
UPDATE search_query_events
SET search_event_id = search_id
WHERE search_event_id IS NULL;
UPDATE search_query_events
SET visitor_key_hash = visitor_hash
WHERE visitor_key_hash IS NULL;
