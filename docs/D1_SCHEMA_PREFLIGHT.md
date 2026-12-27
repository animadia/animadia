# D1 Read-only Schema Preflight

**Purpose:** capture the actual D1 schema before any migration, backup restore, or data reconciliation.  
**Status:** SQL bundle and automated safety check are prepared; it has **not** been run against production D1.

## Why this is needed

The last repository-recorded live observation is dated 21 December 2026. It reported the database connected and readiness checks passing, but explicitly did not establish every column, index, foreign key, or migration-history entry. That observation is historical and is not a current production audit.

The API Worker configuration points to the existing D1 database binding named `DB`, with database name `animasia-database` and ID `f57550ac-a369-4c0e-9ff5-4c1a602f380c`. Confirm this exact resource in Cloudflare before running any command. Do not create a replacement database.

## Run the inventory

1. Open Cloudflare Dashboard → Workers & Pages → D1 → select the existing database.
2. Confirm the database ID matches the Worker binding above.
3. Open the D1 Console.
4. Open [`07_LIVE_D1_SCHEMA_INVENTORY.sql`](../database/checks/07_LIVE_D1_SCHEMA_INVENTORY.sql).
5. Execute each of the five SELECT statements separately.
6. Save the output privately with the UTC capture time, database name/ID, and current Git commit.
7. Do not publish account records, credentials, personal information, or private contribution content. This SQL returns schema metadata only.

The five result sets cover:
- Tables, views, indexes, triggers, and visible migration-ledger objects.
- All table columns and primary-key positions.
- Index uniqueness, order, partial status, and indexed columns.
- Foreign-key relationships and referential actions.
- Common migration-ledger table names.

A missing conventional migration-ledger table is not proof that no migrations were ever applied. Compare the schema snapshot against the exact migration SQL and deployment history.

## Migration risks found in source review

- `0010_documentation_video_metadata.sql` contains 16 `ALTER TABLE ... ADD COLUMN` statements without per-column existence guards. It is not safe to rerun blindly. Before applying, inspect each target table and column in the live inventory.
- `0011_repair_search_query_event_columns.sql` is explicitly a one-time repair. Its own instructions require checking both columns are absent before applying. Do not rerun it blindly.
- `0012_archive_provenance_ledger.sql` is additive and has append-only triggers, but production application is not confirmed. Do not assume the table exists.
- Migrations 0006–0009 also depend on specific existing base tables and foreign-key targets. A matching table name is not proof of compatible structure.

## What happens after capture

The schema snapshot must be compared with migrations 0006–0012, the Worker readiness contract, and the existing production audit. Record every difference as:
- exact match,
- missing table,
- missing column,
- unexpected column,
- index difference,
- foreign-key difference,
- migration history unknown,
- or candidate legacy equivalent requiring manual review.

No schema write is authorized by this preflight. The next gate is a protected D1 export and a restore rehearsal in a separate staging database. Only after both pass may a production migration proposal be prepared.

## Completion record

| Evidence | Status |
|---|---|
| Correct production D1 ID confirmed in Cloudflare | Pending |
| Five read-only result sets captured | Pending |
| Snapshot stored in approved private location | Pending |
| Compared with migrations 0006–0012 | Pending |
| Differences reviewed | Pending |
| Backup export completed | Pending |
| SHA-256 checksum recorded | Pending |
| Restore tested on separate staging D1 | Pending |
| Reviewer approval | Pending |

Do not mark T2.1 complete until all required operational evidence exists.
