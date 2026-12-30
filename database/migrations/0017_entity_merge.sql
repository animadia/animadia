-- Aditif: alias nama organisasi dan log penggabungan (bisa dibatalkan).
-- Tidak mengubah data lama. Jalankan setelah D1 di-backup.
CREATE TABLE IF NOT EXISTS organization_aliases (
  alias_key TEXT PRIMARY KEY,
  alias_name TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  merge_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_organization_aliases_org ON organization_aliases (organization_id);

CREATE TABLE IF NOT EXISTS organization_merges (
  merge_id TEXT PRIMARY KEY,
  kept_id TEXT NOT NULL,
  merged_id TEXT NOT NULL,
  kept_name TEXT NOT NULL,
  merged_name TEXT NOT NULL,
  changes_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  undone_at TEXT
);
-- Satu organisasi hanya boleh punya satu penggabungan yang masih berlaku.
CREATE UNIQUE INDEX IF NOT EXISTS idx_organization_merges_active ON organization_merges (merged_id) WHERE undone_at IS NULL;
