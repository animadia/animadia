-- AnimaSipar D1 v12: append-only archive provenance ledger.
-- Additive only. Apply to a backup/staging database first.
-- This migration creates a new ledger and does not rewrite existing archive records.

CREATE TABLE IF NOT EXISTS archive_provenance_events (
  provenance_event_id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('film','person','organization','festival','event','documentation')),
  entity_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'source_added','source_checked','source_corrected','rights_reviewed',
    'verification_decision','record_imported','record_linked','note_added'
  )),
  source_type TEXT NOT NULL DEFAULT 'other' CHECK (source_type IN (
    'official_website','creator_statement','studio_statement','institutional_archive',
    'government_record','research_publication','news_media','festival_catalogue',
    'social_media','community_submission','other'
  )),
  source_url TEXT,
  source_title TEXT NOT NULL DEFAULT '',
  source_publisher TEXT NOT NULL DEFAULT '',
  source_published_at TEXT,
  source_accessed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  evidence_summary TEXT NOT NULL DEFAULT '',
  rights_status TEXT NOT NULL DEFAULT 'unknown' CHECK (rights_status IN (
    'unknown','permission_granted','licensed','public_domain','restricted','not_applicable'
  )),
  verification_status TEXT NOT NULL DEFAULT 'unreviewed' CHECK (verification_status IN (
    'unreviewed','corroborated','verified','disputed','rejected'
  )),
  visibility TEXT NOT NULL DEFAULT 'internal' CHECK (visibility IN ('internal','public','restricted')),
  actor_account_id TEXT REFERENCES v8_accounts(account_id),
  reviewer_account_id TEXT REFERENCES v8_accounts(account_id),
  supersedes_event_id TEXT REFERENCES archive_provenance_events(provenance_event_id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (source_url IS NULL OR (length(source_url) <= 2048 AND source_url LIKE 'https://%')),
  CHECK (length(source_title) <= 300),
  CHECK (length(source_publisher) <= 200),
  CHECK (length(evidence_summary) <= 4000)
);

CREATE INDEX IF NOT EXISTS idx_archive_provenance_entity
  ON archive_provenance_events(entity_type, entity_id, source_accessed_at DESC);

CREATE INDEX IF NOT EXISTS idx_archive_provenance_review
  ON archive_provenance_events(verification_status, visibility, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_archive_provenance_source
  ON archive_provenance_events(source_type, source_accessed_at DESC);

-- Corrections are represented by a new event linked through supersedes_event_id.
-- Existing evidence is never silently overwritten or deleted.
CREATE TRIGGER IF NOT EXISTS trg_archive_provenance_no_update
BEFORE UPDATE ON archive_provenance_events
BEGIN
  SELECT RAISE(ABORT, 'archive provenance is append-only; add a superseding event');
END;

CREATE TRIGGER IF NOT EXISTS trg_archive_provenance_no_delete
BEFORE DELETE ON archive_provenance_events
BEGIN
  SELECT RAISE(ABORT, 'archive provenance is append-only; add a restriction or superseding event');
END;
