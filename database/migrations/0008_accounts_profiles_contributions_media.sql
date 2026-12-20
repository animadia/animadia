-- AnimaSipar v8 account, profile, contribution, and media archive foundation.
-- Additive and idempotent. No existing records are dropped or rewritten.
-- Password material is isolated in v8_account_credentials and must never be
-- returned by any public or admin API.

CREATE TABLE IF NOT EXISTS v8_accounts (
  account_id TEXT PRIMARY KEY,
  account_type TEXT NOT NULL CHECK (account_type IN ('consumer','creator','studio','community')),
  full_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active','suspended','closed')),
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified','pending','verified','rejected')),
  avatar_url TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v8_accounts_name ON v8_accounts(lower(full_name));
CREATE INDEX IF NOT EXISTS idx_v8_accounts_verification ON v8_accounts(verification_status, created_at);

CREATE TABLE IF NOT EXISTS v8_account_credentials (
  account_id TEXT PRIMARY KEY REFERENCES v8_accounts(account_id),
  password_hash TEXT NOT NULL,
  hash_algorithm TEXT NOT NULL DEFAULT 'argon2id' CHECK (hash_algorithm = 'argon2id'),
  password_changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS v8_profiles (
  account_id TEXT PRIMARY KEY REFERENCES v8_accounts(account_id),
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  biography TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  cover_url TEXT,
  profile_layout_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS v8_profile_links (
  account_id TEXT NOT NULL REFERENCES v8_accounts(account_id),
  provider TEXT NOT NULL CHECK (provider IN ('website','instagram','x','facebook','letterboxd','imdb','linkedin')),
  url TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(account_id, provider)
);

CREATE TABLE IF NOT EXISTS v8_profile_posts (
  post_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES v8_accounts(account_id),
  body TEXT NOT NULL DEFAULT '',
  media_json TEXT NOT NULL DEFAULT '[]',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','unlisted','private')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v8_profile_posts_account ON v8_profile_posts(account_id, created_at DESC);

CREATE TABLE IF NOT EXISTS v8_sessions (
  session_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES v8_accounts(account_id),
  token_hash TEXT NOT NULL UNIQUE,
  device_hash TEXT NOT NULL,
  csrf_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_used_at TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v8_sessions_account ON v8_sessions(account_id, expires_at, revoked_at);
CREATE INDEX IF NOT EXISTS idx_v8_sessions_device ON v8_sessions(device_hash, expires_at);

CREATE TABLE IF NOT EXISTS v8_device_accounts (
  device_hash TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES v8_accounts(account_id),
  display_order INTEGER NOT NULL CHECK (display_order BETWEEN 1 AND 5),
  last_authenticated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT NOT NULL,
  PRIMARY KEY(device_hash, account_id),
  UNIQUE(device_hash, display_order)
);
CREATE INDEX IF NOT EXISTS idx_v8_device_accounts_expiry ON v8_device_accounts(device_hash, expires_at);

CREATE TABLE IF NOT EXISTS v8_identity_claim_requests (
  claim_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES v8_accounts(account_id),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('person','organization')),
  entity_id TEXT NOT NULL,
  requested_name TEXT NOT NULL,
  request_status TEXT NOT NULL DEFAULT 'pending' CHECK (request_status IN ('pending','approved','rejected','more_information')),
  requester_note TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT,
  reviewer_note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_v8_identity_claim_status ON v8_identity_claim_requests(request_status, created_at);

CREATE TABLE IF NOT EXISTS v8_login_attempts (
  identifier_hash TEXT PRIMARY KEY,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS v8_comments (
  comment_id TEXT PRIMARY KEY,
  film_id TEXT NOT NULL,
  parent_id TEXT,
  account_id TEXT REFERENCES v8_accounts(account_id),
  visitor_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  body TEXT NOT NULL,
  moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('published','pending','hidden','rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v8_comments_film ON v8_comments(film_id, moderation_status, created_at);
CREATE INDEX IF NOT EXISTS idx_v8_comments_parent ON v8_comments(parent_id);

CREATE TABLE IF NOT EXISTS v8_contributions (
  contribution_id TEXT PRIMARY KEY,
  contribution_type TEXT NOT NULL CHECK (contribution_type IN ('data_report','profile_correction','festival_info','festival_schedule','festival_update','film_information','organization_application','other')),
  entity_type TEXT NOT NULL DEFAULT '',
  entity_id TEXT NOT NULL DEFAULT '',
  section_key TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  event_date TEXT,
  source_url TEXT,
  contributor_name TEXT NOT NULL DEFAULT 'Anonim',
  account_id TEXT REFERENCES v8_accounts(account_id),
  visitor_hash TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending','approved','rejected','needs_information')),
  reviewer_note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_v8_contributions_queue ON v8_contributions(review_status, created_at);

CREATE TABLE IF NOT EXISTS v8_profile_media (
  media_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES v8_accounts(account_id),
  asset_role TEXT NOT NULL CHECK (asset_role IN ('avatar','cover')),
  source_url TEXT NOT NULL,
  public_url TEXT NOT NULL,
  storage_key TEXT NOT NULL DEFAULT '',
  rights_status TEXT NOT NULL DEFAULT 'unverified' CHECK (rights_status IN ('unverified','approved','rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  archive_status TEXT NOT NULL DEFAULT 'pending' CHECK (archive_status IN ('pending','archived','skipped','failed')),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(account_id, asset_role, source_url)
);
CREATE INDEX IF NOT EXISTS idx_v8_profile_media_archive ON v8_profile_media(archive_status, created_at);

CREATE TABLE IF NOT EXISTS v8_media_archive_jobs (
  asset_id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  asset_role TEXT NOT NULL,
  eligible_after TEXT NOT NULL,
  archive_status TEXT NOT NULL DEFAULT 'pending' CHECK (archive_status IN ('pending','archived','skipped','failed')),
  last_error TEXT,
  archived_at TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_v8_archive_queue ON v8_media_archive_jobs(archive_status, eligible_after);
