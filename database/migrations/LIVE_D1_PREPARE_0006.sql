-- AnimaSipar: live D1 compatibility preflight for the inspected production database.
-- RUN ONCE ONLY on the existing database f57550ac-a369-4c0e-9ff5-4c1a602f380c,
-- before 0006_legacy_v6.sql. Do NOT run on a fresh database or after v6 is complete.
--
-- The inspected live film_view_events table has visitor_hash but not the v6
-- visitor_key_hash, dedupe_bucket, or referrer_group columns. The v6 migration
-- creates an index that requires visitor_key_hash and dedupe_bucket. These
-- additive columns let the v6 migration proceed without replacing the legacy
-- table or deleting any existing view rows.
ALTER TABLE film_view_events ADD COLUMN visitor_key_hash TEXT;
ALTER TABLE film_view_events ADD COLUMN dedupe_bucket TEXT;
ALTER TABLE film_view_events ADD COLUMN referrer_group TEXT;

-- Preserve the old visitor identity and retain each legacy event as an
-- individually identifiable pre-bucketed row. New code must write its own
-- actual dedupe bucket if it ever starts writing to this legacy table.
UPDATE film_view_events
SET visitor_key_hash = visitor_hash
WHERE visitor_key_hash IS NULL;

UPDATE film_view_events
SET dedupe_bucket = 'legacy:' || view_id
WHERE dedupe_bucket IS NULL;
