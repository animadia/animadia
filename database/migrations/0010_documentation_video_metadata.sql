-- AnimaSipar D1 expansion v10: documentation sources, media rights, and multi-video metadata.
-- Additive only. Apply once after the v6, v7, v8, and v9 migrations have been
-- verified on a backup/staging database. This migration adds columns, not rows.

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
