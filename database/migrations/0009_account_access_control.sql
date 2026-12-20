-- AnimaSipar v9: account-level access requests for film and archive editing.
-- This is additive. It does not replace the live organization_members or content_edit_permissions tables.
-- Apply only after testing and backing up the target D1 database.

CREATE TABLE IF NOT EXISTS v8_permission_requests (
  request_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES v8_accounts(account_id),
  entity_type TEXT NOT NULL CHECK(entity_type IN ('film','organization','person','festival')),
  entity_id TEXT NOT NULL,
  permission_level TEXT NOT NULL DEFAULT 'edit' CHECK(permission_level IN ('view','edit','manage')),
  requester_note TEXT NOT NULL DEFAULT '',
  request_status TEXT NOT NULL DEFAULT 'pending' CHECK(request_status IN ('pending','approved','rejected','withdrawn','needs_information')),
  reviewer_note TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_v8_permission_requests_account
  ON v8_permission_requests(account_id,created_at DESC);

CREATE INDEX IF NOT EXISTS idx_v8_permission_requests_queue
  ON v8_permission_requests(request_status,created_at);

CREATE UNIQUE INDEX IF NOT EXISTS idx_v8_permission_requests_pending_unique
  ON v8_permission_requests(account_id,entity_type,entity_id)
  WHERE request_status='pending';


CREATE TABLE IF NOT EXISTS v8_organization_profile_links (
  organization_id TEXT NOT NULL REFERENCES organizations(organization_id),
  provider TEXT NOT NULL CHECK(provider IN ('website','instagram','x','facebook','letterboxd','imdb','linkedin')),
  url TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(organization_id,provider)
);

CREATE TABLE IF NOT EXISTS v8_organization_profile_posts (
  post_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(organization_id),
  created_by_user_id TEXT NOT NULL REFERENCES v8_accounts(account_id),
  body TEXT NOT NULL DEFAULT '',
  media_json TEXT NOT NULL DEFAULT '[]',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','draft','hidden')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_v8_org_profile_posts_public
  ON v8_organization_profile_posts(organization_id,visibility,created_at DESC);


-- Dedicated account-system organization memberships. Keep legacy v6
-- organization_memberships untouched; new accounts use v8 identity records.
CREATE TABLE IF NOT EXISTS v8_organization_memberships (
  membership_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(organization_id),
  user_id TEXT NOT NULL REFERENCES v8_accounts(account_id),
  member_role TEXT NOT NULL CHECK (member_role IN ('owner','admin','editor','member')),
  membership_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (membership_status IN ('pending','active','rejected','removed')),
  granted_by_user_id TEXT REFERENCES v8_accounts(account_id),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(organization_id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_v8_org_memberships_user_status
  ON v8_organization_memberships(user_id,membership_status);
CREATE INDEX IF NOT EXISTS idx_v8_org_memberships_org_status
  ON v8_organization_memberships(organization_id,membership_status);

-- Account-scoped permissions do not rename or rewrite legacy v6
-- film_edit_permissions. They cover all supported archive entity types.
CREATE TABLE IF NOT EXISTS v8_content_edit_permissions (
  permission_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES v8_accounts(account_id),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('film','organization','person','festival')),
  entity_id TEXT NOT NULL,
  permission_level TEXT NOT NULL DEFAULT 'edit'
    CHECK (permission_level IN ('view','edit','manage')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id,entity_type,entity_id)
);
CREATE INDEX IF NOT EXISTS idx_v8_content_edit_permissions_user
  ON v8_content_edit_permissions(user_id,entity_type,entity_id,is_active,expires_at);


-- One active reaction per actor and comment. actor_key distinguishes an
-- authenticated account from a guest browser visitor without storing raw IDs.
CREATE TABLE IF NOT EXISTS v8_comment_reactions (
  reaction_id TEXT PRIMARY KEY,
  comment_id TEXT NOT NULL REFERENCES v8_comments(comment_id) ON DELETE CASCADE,
  actor_key TEXT NOT NULL,
  account_id TEXT REFERENCES v8_accounts(account_id),
  visitor_hash TEXT NOT NULL,
  reaction_type TEXT NOT NULL CHECK (reaction_type IN ('like','dislike')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(comment_id,actor_key)
);
CREATE INDEX IF NOT EXISTS idx_v8_comment_reactions_comment
  ON v8_comment_reactions(comment_id,reaction_type);
