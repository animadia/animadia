-- Indexes for the lookups the public catalogue runs once per film or organization.
-- Additive only. NOT applied automatically: back up D1 first, then run once in the D1 console.
-- Building an index reads each table once and counts against the daily quota.
CREATE INDEX IF NOT EXISTS idx_sources_entity ON sources(entity_type, entity_id, created_at);
CREATE INDEX IF NOT EXISTS idx_film_media_assignments_film ON film_media_assignments(film_id, media_role);
