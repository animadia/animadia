-- AnimaSipar IP archive registry.
-- Additive migration only; does not modify film, organization, or event records.
-- The two undocumented internal fields mentioned in the source workbook are intentionally omitted.

CREATE TABLE IF NOT EXISTS ip_registry (
  ip_id TEXT PRIMARY KEY,
  ip_name TEXT NOT NULL,
  ip_slug TEXT NOT NULL UNIQUE,
  ip_stage TEXT,
  ip_type TEXT,
  ip_category TEXT,
  first_release_year INTEGER,
  creator_name TEXT,
  owner_organization_name TEXT,
  status TEXT,
  description TEXT,
  ip_name_alt TEXT,
  notes TEXT,
  source_url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'needs_review',
  publication_status TEXT NOT NULL DEFAULT 'draft',
  source_title TEXT,
  collection_note TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  archived_at TEXT,
  owner_organization_id TEXT,
  owner_profile_slug TEXT,
  banner_url TEXT,
  poster_url TEXT,
  poster_alt_text TEXT
);

CREATE INDEX IF NOT EXISTS idx_ip_registry_public
  ON ip_registry(publication_status, archived_at, ip_name);
CREATE INDEX IF NOT EXISTS idx_ip_registry_owner
  ON ip_registry(owner_organization_id, archived_at);
CREATE INDEX IF NOT EXISTS idx_ip_registry_stage_category
  ON ip_registry(ip_stage, ip_category);
