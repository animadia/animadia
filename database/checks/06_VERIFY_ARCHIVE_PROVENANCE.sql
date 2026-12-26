-- Read-only verification for migration 0012.
SELECT name, type, sql
FROM sqlite_master
WHERE name IN (
  'archive_provenance_events',
  'idx_archive_provenance_entity',
  'idx_archive_provenance_review',
  'idx_archive_provenance_source',
  'trg_archive_provenance_no_update',
  'trg_archive_provenance_no_delete'
)
ORDER BY type, name;

PRAGMA table_info(archive_provenance_events);
PRAGMA foreign_key_list(archive_provenance_events);
