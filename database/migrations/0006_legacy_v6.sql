-- AnimaSipar D1 expansion v6
-- Additive migration only. No DROP, DELETE, or destructive rewrite.
-- Assumes the existing v1 core tables: films, people, organizations,
-- film_credits, film_organizations, media_assets, festival_events,
-- app_users, public_profiles, comments, film_ratings, sources.
-- Apply only after taking a D1 backup and verifying these tables exist.

CREATE TABLE IF NOT EXISTS film_media_assignments (
  assignment_id TEXT PRIMARY KEY,
  film_id TEXT NOT NULL REFERENCES films(film_id),
  asset_id TEXT NOT NULL REFERENCES media_assets(asset_id),
  media_role TEXT NOT NULL CHECK (media_role IN ('poster','banner','backdrop','still','gallery','thumbnail','other')),
  placement_slot TEXT NOT NULL DEFAULT 'film_detail',
  title_override TEXT,
  alt_text_override TEXT,
  is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0,1)),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  display_order INTEGER NOT NULL DEFAULT 0,
  starts_at TEXT,
  ends_at TEXT,
  rights_status TEXT NOT NULL DEFAULT 'unknown',
  created_by_user_id TEXT REFERENCES app_users(user_id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  archived_at TEXT,
  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at >= starts_at)
);

CREATE INDEX IF NOT EXISTS idx_film_media_film_role_active
  ON film_media_assignments(film_id, media_role, is_active, display_order);
CREATE INDEX IF NOT EXISTS idx_film_media_slot_active
  ON film_media_assignments(placement_slot, is_active, starts_at, ends_at);

CREATE TABLE IF NOT EXISTS film_video_embeds (
  video_id TEXT PRIMARY KEY,
  film_id TEXT NOT NULL REFERENCES films(film_id),
  provider TEXT NOT NULL CHECK (provider IN ('youtube','vimeo','other')),
  video_role TEXT NOT NULL DEFAULT 'trailer' CHECK (video_role IN ('teaser','trailer','full_film','clip','behind_the_scenes','interview','making_of','documentation','other')),
  source_url TEXT NOT NULL,
  embed_url TEXT NOT NULL,
  external_video_id TEXT,
  thumbnail_url TEXT,
  title TEXT,
  description TEXT,
  language TEXT,
  duration_seconds INTEGER,
  rights_status TEXT NOT NULL DEFAULT 'unknown',
  is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0,1)),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  display_order INTEGER NOT NULL DEFAULT 0,
  source_id TEXT REFERENCES sources(source_id),
  verification_status TEXT NOT NULL DEFAULT 'needs_review',
  created_by_user_id TEXT REFERENCES app_users(user_id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  archived_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_film_video_film_role_active
  ON film_video_embeds(film_id, video_role, is_active, display_order);

CREATE TABLE IF NOT EXISTS site_editor_blocks (
  block_id TEXT PRIMARY KEY,
  page_key TEXT NOT NULL,
  block_key TEXT NOT NULL,
  block_type TEXT NOT NULL CHECK (block_type IN ('text','image','video_embed','gallery','section','button','banner','custom_block')),
  content_json TEXT NOT NULL DEFAULT '{}',
  layout_json TEXT NOT NULL DEFAULT '{}',
  sort_order INTEGER NOT NULL DEFAULT 0,
  visibility_status TEXT NOT NULL DEFAULT 'published' CHECK (visibility_status IN ('draft','published','hidden','archived')),
  updated_by_user_id TEXT REFERENCES app_users(user_id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(page_key, block_key)
);

CREATE INDEX IF NOT EXISTS idx_site_editor_blocks_page_order
  ON site_editor_blocks(page_key, visibility_status, sort_order);

CREATE TABLE IF NOT EXISTS site_editor_revisions (
  revision_id TEXT PRIMARY KEY,
  page_key TEXT NOT NULL,
  revision_number INTEGER NOT NULL,
  snapshot_json TEXT NOT NULL,
  change_summary TEXT,
  published_at TEXT,
  created_by_user_id TEXT REFERENCES app_users(user_id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(page_key, revision_number)
);

CREATE TABLE IF NOT EXISTS external_film_ratings (
  source_rating_id TEXT PRIMARY KEY,
  film_id TEXT NOT NULL REFERENCES films(film_id),
  provider TEXT NOT NULL CHECK (provider IN ('imdb','letterboxd','official_site','other')),
  external_title_id TEXT,
  external_url TEXT,
  average_rating REAL,
  rating_scale_max REAL NOT NULL,
  normalized_rating_5 REAL,
  vote_count INTEGER,
  collection_method TEXT NOT NULL DEFAULT 'manual_entry' CHECK (collection_method IN ('official_api','approved_embed','manual_entry','partner_feed','other')),
  access_permission_status TEXT NOT NULL DEFAULT 'unknown' CHECK (access_permission_status IN ('approved','application_pending','not_available','manual_only','unknown')),
  collected_at TEXT,
  refresh_interval_hours INTEGER NOT NULL DEFAULT 5,
  next_refresh_at TEXT,
  refresh_status TEXT NOT NULL DEFAULT 'not_configured' CHECK (refresh_status IN ('active','paused','error','not_configured')),
  refresh_error TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(film_id, provider)
);

CREATE INDEX IF NOT EXISTS idx_external_ratings_due
  ON external_film_ratings(refresh_status, next_refresh_at);

CREATE TABLE IF NOT EXISTS external_film_rating_snapshots (
  snapshot_id TEXT PRIMARY KEY,
  source_rating_id TEXT NOT NULL REFERENCES external_film_ratings(source_rating_id),
  average_rating REAL,
  rating_scale_max REAL NOT NULL,
  normalized_rating_5 REAL,
  vote_count INTEGER,
  captured_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  collection_note TEXT
);

CREATE INDEX IF NOT EXISTS idx_external_rating_snapshots_source_time
  ON external_film_rating_snapshots(source_rating_id, captured_at);

CREATE TABLE IF NOT EXISTS film_view_events (
  view_id TEXT PRIMARY KEY,
  film_id TEXT NOT NULL REFERENCES films(film_id),
  visitor_key_hash TEXT NOT NULL,
  viewed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  dedupe_bucket TEXT NOT NULL,
  referrer_group TEXT,
  CHECK (length(visitor_key_hash) <= 128)
);

CREATE INDEX IF NOT EXISTS idx_film_view_events_recent
  ON film_view_events(viewed_at, film_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_film_view_events_dedupe
  ON film_view_events(film_id, visitor_key_hash, dedupe_bucket);

CREATE TABLE IF NOT EXISTS film_popularity_windows (
  popularity_id TEXT PRIMARY KEY,
  film_id TEXT NOT NULL REFERENCES films(film_id),
  window_start TEXT NOT NULL,
  window_end TEXT NOT NULL,
  view_count INTEGER NOT NULL DEFAULT 0,
  unique_viewers INTEGER NOT NULL DEFAULT 0,
  computed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(film_id, window_start, window_end)
);

CREATE INDEX IF NOT EXISTS idx_film_popularity_window
  ON film_popularity_windows(window_end, view_count DESC);

CREATE TABLE IF NOT EXISTS search_query_events (
  search_event_id TEXT PRIMARY KEY,
  normalized_query TEXT NOT NULL,
  visitor_key_hash TEXT,
  searched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  result_count INTEGER NOT NULL DEFAULT 0,
  is_suggestion_click INTEGER NOT NULL DEFAULT 0 CHECK (is_suggestion_click IN (0,1))
);

CREATE INDEX IF NOT EXISTS idx_search_query_events_recent
  ON search_query_events(searched_at, normalized_query);

CREATE TABLE IF NOT EXISTS search_suggestion_stats (
  normalized_query TEXT PRIMARY KEY,
  display_query TEXT NOT NULL,
  search_count_2h INTEGER NOT NULL DEFAULT 0,
  unique_searchers_2h INTEGER NOT NULL DEFAULT 0,
  trend_score REAL NOT NULL DEFAULT 0,
  window_start TEXT,
  window_end TEXT,
  computed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  visibility_status TEXT NOT NULL DEFAULT 'visible' CHECK (visibility_status IN ('visible','hidden','review'))
);

CREATE INDEX IF NOT EXISTS idx_search_suggestion_rank
  ON search_suggestion_stats(visibility_status, trend_score DESC, search_count_2h DESC);

CREATE TABLE IF NOT EXISTS comment_reactions (
  reaction_id TEXT PRIMARY KEY,
  comment_id TEXT NOT NULL REFERENCES comments(comment_id),
  user_id TEXT NOT NULL REFERENCES app_users(user_id),
  reaction_type TEXT NOT NULL CHECK (reaction_type IN ('like','dislike')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(comment_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_comment_reactions_comment_type
  ON comment_reactions(comment_id, reaction_type);

CREATE TABLE IF NOT EXISTS contribution_claims (
  claim_id TEXT PRIMARY KEY,
  film_id TEXT NOT NULL REFERENCES films(film_id),
  user_id TEXT NOT NULL REFERENCES app_users(user_id),
  person_id TEXT REFERENCES people(person_id),
  claimed_name TEXT NOT NULL,
  credit_role TEXT NOT NULL,
  evidence_url TEXT,
  explanation TEXT,
  claim_status TEXT NOT NULL DEFAULT 'self_reported' CHECK (claim_status IN ('self_reported','pending','confirmed','disputed','rejected')),
  visibility_status TEXT NOT NULL DEFAULT 'labelled_pending' CHECK (visibility_status IN ('labelled_pending','public_verified','hidden')),
  moderated_by_user_id TEXT REFERENCES app_users(user_id),
  moderator_note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_contribution_claims_film_status
  ON contribution_claims(film_id, claim_status);
CREATE INDEX IF NOT EXISTS idx_contribution_claims_user
  ON contribution_claims(user_id, created_at);

CREATE TABLE IF NOT EXISTS people_name_aliases (
  alias_id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES people(person_id),
  alias_name TEXT NOT NULL,
  source_url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'needs_review',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(person_id, alias_name)
);

CREATE INDEX IF NOT EXISTS idx_people_alias_name
  ON people_name_aliases(alias_name);

CREATE TABLE IF NOT EXISTS organization_verification_requests (
  request_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(organization_id),
  submitted_by_user_id TEXT NOT NULL REFERENCES app_users(user_id),
  evidence_type TEXT,
  evidence_url TEXT,
  evidence_note TEXT,
  request_status TEXT NOT NULL DEFAULT 'pending' CHECK (request_status IN ('pending','approved','rejected','more_information')),
  reviewed_by_user_id TEXT REFERENCES app_users(user_id),
  reviewer_note TEXT,
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_org_verification_queue
  ON organization_verification_requests(request_status, submitted_at);

CREATE TABLE IF NOT EXISTS organization_memberships (
  membership_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(organization_id),
  user_id TEXT NOT NULL REFERENCES app_users(user_id),
  organization_role TEXT NOT NULL CHECK (organization_role IN ('owner','admin','editor','viewer')),
  membership_status TEXT NOT NULL DEFAULT 'pending' CHECK (membership_status IN ('pending','active','suspended','revoked')),
  invited_by_user_id TEXT REFERENCES app_users(user_id),
  approved_by_user_id TEXT REFERENCES app_users(user_id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_memberships_user_status
  ON organization_memberships(user_id, membership_status);
CREATE INDEX IF NOT EXISTS idx_org_memberships_org_status
  ON organization_memberships(organization_id, membership_status);

CREATE TABLE IF NOT EXISTS film_edit_permissions (
  permission_id TEXT PRIMARY KEY,
  film_id TEXT NOT NULL REFERENCES films(film_id),
  user_id TEXT REFERENCES app_users(user_id),
  organization_id TEXT REFERENCES organizations(organization_id),
  permission_role TEXT NOT NULL DEFAULT 'editor' CHECK (permission_role IN ('owner','editor','reviewer')),
  permission_status TEXT NOT NULL DEFAULT 'active' CHECK (permission_status IN ('pending','active','revoked','expired')),
  granted_by_user_id TEXT REFERENCES app_users(user_id),
  expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((user_id IS NOT NULL) OR (organization_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_film_edit_permissions_user
  ON film_edit_permissions(user_id, permission_status, film_id);
CREATE INDEX IF NOT EXISTS idx_film_edit_permissions_org
  ON film_edit_permissions(organization_id, permission_status, film_id);

CREATE TABLE IF NOT EXISTS profile_posts (
  post_id TEXT PRIMARY KEY,
  public_profile_id TEXT NOT NULL REFERENCES public_profiles(public_profile_id),
  author_user_id TEXT NOT NULL REFERENCES app_users(user_id),
  post_type TEXT NOT NULL DEFAULT 'project' CHECK (post_type IN ('project','image','video','article','update')),
  title TEXT,
  body TEXT,
  visibility_status TEXT NOT NULL DEFAULT 'published' CHECK (visibility_status IN ('draft','published','unlisted','archived')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  archived_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_profile_posts_feed
  ON profile_posts(public_profile_id, visibility_status, created_at DESC);

CREATE TABLE IF NOT EXISTS profile_post_media (
  post_media_id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES profile_posts(post_id),
  asset_id TEXT NOT NULL REFERENCES media_assets(asset_id),
  display_order INTEGER NOT NULL DEFAULT 0,
  caption TEXT,
  UNIQUE(post_id, asset_id)
);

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

CREATE INDEX IF NOT EXISTS idx_documentation_film_status
  ON documentation_entries(film_id, publication_status, created_at DESC);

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

CREATE INDEX IF NOT EXISTS idx_documentation_media_order
  ON documentation_media(documentation_id, display_order);

CREATE TABLE IF NOT EXISTS user_password_credentials (
  user_id TEXT PRIMARY KEY REFERENCES app_users(user_id),
  password_hash TEXT NOT NULL,
  hash_algorithm TEXT NOT NULL DEFAULT 'argon2id' CHECK (hash_algorithm IN ('argon2id')),
  password_changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_sessions (
  session_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES app_users(user_id),
  session_token_hash TEXT NOT NULL UNIQUE,
  device_id_hash TEXT,
  csrf_token_hash TEXT,
  expires_at TEXT NOT NULL,
  last_used_at TEXT,
  rotated_from_session_id TEXT REFERENCES user_sessions(session_id),
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_expiry
  ON user_sessions(user_id, expires_at, revoked_at);
CREATE INDEX IF NOT EXISTS idx_user_sessions_device
  ON user_sessions(device_id_hash, expires_at);

CREATE TABLE IF NOT EXISTS trusted_device_accounts (
  device_id_hash TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES app_users(user_id),
  display_order INTEGER NOT NULL DEFAULT 1 CHECK (display_order BETWEEN 1 AND 5),
  last_authenticated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(device_id_hash, user_id),
  UNIQUE(device_id_hash, display_order)
);

CREATE INDEX IF NOT EXISTS idx_trusted_device_expiry
  ON trusted_device_accounts(device_id_hash, expires_at);
