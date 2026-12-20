-- AnimaSipar D1 expansion v10: documentation sources, media rights, and multi-video metadata.
-- Additive only. Apply once after the v6, v7, v8, and v9 migrations have been
-- verified on a backup/staging database. This migration adds columns, not rows.

-- Restore the two base documentation tables when the live database is on a
-- partial v6 rollout. This is additive and preserves any existing rows/tables.
CREATE TABLE IF NOT EXISTS documentation_entries (
  documentation_id TEXT PRIMARY KEY,
  film_id TEXT REFERENCES films(film_id),
  title TEXT NOT NULL,
  summary TEXT,
  body_markdown TEXT,
  documentation_type TEXT NOT NULL DEFAULT 'article' CHECK (documentation_type IN ('article','production_note','making_of','interview','research','archive_note','other')),
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft','published','archived')),
  verification_status TEXT NOT NULL DEFAULT 'needs_review',
  created_by_user_id TEXT REFERENCES app_users(user_id),
  updated_by_user_id TEXT REFERENCES app_users(user_id),
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS documentation_media (
  documentation_media_id TEXT PRIMARY KEY,
  documentation_id TEXT NOT NULL REFERENCES documentation_entries(documentation_id),
  asset_id TEXT REFERENCES media_assets(asset_id),
  provider TEXT CHECK (provider IN ('youtube','vimeo','other')),
  source_url TEXT,
  embed_url TEXT,
  media_role TEXT NOT NULL DEFAULT 'attachment',
  display_order INTEGER NOT NULL DEFAULT 0,
  caption TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE documentation_entries ADD COLUMN source_url TEXT;
ALTER TABLE documentation_entries ADD COLUMN source_title TEXT;
ALTER TABLE documentation_entries ADD COLUMN author_credit TEXT;
ALTER TABLE documentation_entries ADD COLUMN rights_status TEXT NOT NULL DEFAULT 'unknown'
  CHECK (rights_status IN ('unknown','permission_granted','licensed','public_domain','rejected'));
ALTER TABLE documentation_entries ADD COLUMN license_name TEXT;
ALTER TABLE documentation_entries ADD COLUMN permission_note TEXT;

ALTER TABLE documentation_media ADD COLUMN media_type TEXT NOT NULL DEFAULT 'link'
  CHECK (media_type IN ('image','gif','video','pdf','link'));
ALTER TABLE documentation_media ADD COLUMN alt_text TEXT;
ALTER TABLE documentation_media ADD COLUMN creator_credit TEXT;
ALTER TABLE documentation_media ADD COLUMN rights_status TEXT NOT NULL DEFAULT 'unknown'
  CHECK (rights_status IN ('unknown','permission_granted','licensed','public_domain','rejected'));
ALTER TABLE documentation_media ADD COLUMN license_name TEXT;
ALTER TABLE documentation_media ADD COLUMN permission_note TEXT;

ALTER TABLE film_video_embeds ADD COLUMN source_title TEXT;
ALTER TABLE film_video_embeds ADD COLUMN creator_credit TEXT;
ALTER TABLE film_video_embeds ADD COLUMN license_name TEXT;
ALTER TABLE film_video_embeds ADD COLUMN permission_note TEXT;

CREATE INDEX IF NOT EXISTS idx_documentation_public_review
  ON documentation_entries(film_id,publication_status,verification_status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_film_video_public_review
  ON film_video_embeds(film_id,is_active,verification_status,display_order);
