-- Organization social media links, normalized and source-aware.
CREATE TABLE IF NOT EXISTS organization_social_links (
  organization_id TEXT NOT NULL REFERENCES organizations(organization_id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('website','youtube','instagram','facebook','tiktok','x','linkedin','other')),
  url TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'needs_review' CHECK (verification_status IN ('verified','partially_verified','needs_review','rejected')),
  evidence_notes TEXT NOT NULL DEFAULT '',
  source_batch TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (organization_id, provider)
);
CREATE INDEX IF NOT EXISTS idx_organization_social_links_status
  ON organization_social_links(verification_status, provider);
