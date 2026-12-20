# AnimaSipar Production Deployment and D1 Schema Audit

**Inspection date:** 20 December 2026

## Deployment target

The public and API Workers have been renamed in place in the existing Cloudflare account:

- Website: https://animasipar.augies270.workers.dev/
- API: https://animasipar-api.augies270.workers.dev/

The existing deployments, API secret, and D1 binding ID were preserved. A fresh source deployment after the repository cleanup is still required to apply the new API CORS origin and health-service label.

The D1 resource itself has not been renamed or migrated. Its data and ID remain intact. A separately backed-up export/import is required before replacing its resource name. See [Deployment Identity](DEPLOYMENT_IDENTITY.md).

## Live D1 observations

The live API status endpoint reports a connected database and these six v6 tables:

- `film_media_assignments`
- `film_video_embeds`
- `film_view_events`
- `film_popularity_windows`
- `search_query_events`
- `comment_reactions`

The latest live `/api/v1/system/status` response reports:

- v6 migration: **partial, 6 of 23 required tables**, with 17 missing.
- v7 runtime tables: **ready, 6 of 6**.

The v7 readiness check reads `sqlite_master`. It does not create or alter tables.

## Schema compatibility caution

The existing production database includes table names that may overlap semantically with the newer v6 schema. These are candidate equivalents, not confirmed replacements. Do not rename, drop, overwrite, or blindly copy between them.

**Do not run the complete v6 migration against production yet.**

Although the migration is additive and uses `CREATE TABLE IF NOT EXISTS`, it can create parallel tables when an earlier table already serves a similar purpose. That could split existing records across two schemas and leave the API reading an empty table.

Use the read-only query [01_LIVE_SCHEMA_COMPATIBILITY.sql](../database/checks/01_LIVE_SCHEMA_COMPATIBILITY.sql) in the D1 Console and inspect the returned `sqlite_master.sql` definitions. The query returns DDL only, not user records, and performs no writes.

After reviewing those definitions:

1. Confirm the base-table columns and foreign-key targets expected by migration v6.
2. Compare candidate equivalent tables, including columns, unique indexes, foreign keys, and whether they contain records.
3. Decide table-by-table whether the API should use an existing table, whether a compatibility view is safe, or whether a new table is genuinely required.
4. Prepare a forward-only, additive migration with explicit data-preserving mapping where needed.
5. Take a D1 backup, test the exact migration against a copy, then run pre-checks and post-checks.

## Other production configuration notes

- The Worker source has a `scheduled()` handler, but no Cron trigger was configured at the last Cloudflare settings inspection. The scheduled rating recomputation and retention cleanup therefore need a Cron trigger before they can run periodically.
- The Worker source expects an R2 bucket binding named `MEDIA` for file uploads. Without it, the upload route deliberately returns HTTP 501 and the UI must use HTTPS external image URLs for now.
- The CORS allowlist must include the verified AnimaSipar website origin after the resource rename. Do not deploy an unverified origin.
- Do not put admin keys, API tokens, or other secrets in source files or SQL audit outputs.

## Scope and limitations

The live API status endpoint was successfully queried during this review. The D1 schema compatibility SQL is committed but has not been executed against production. No production schema has been changed by this audit.
