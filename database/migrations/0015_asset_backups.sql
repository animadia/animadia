-- Aditif: hanya menambah tabel log backup aset. Jalankan setelah D1 di-backup.
CREATE TABLE IF NOT EXISTS asset_backups (
  backup_id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  asset_role TEXT NOT NULL,
  source_url TEXT NOT NULL DEFAULT '',
  origin_url TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  sha256 TEXT NOT NULL DEFAULT '',
  backup_path TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','success','failed','skipped')),
  reason TEXT NOT NULL DEFAULT '',
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (asset_id, source_url, sha256)
);
CREATE INDEX IF NOT EXISTS idx_asset_backups_updated ON asset_backups (updated_at DESC);
