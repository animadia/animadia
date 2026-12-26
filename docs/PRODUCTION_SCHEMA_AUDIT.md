# AnimaSipar Production Deployment and D1 Schema Audit

**Inspection date:** 21 December 2026

## Deployment target

The public and API Workers have been renamed in place in the existing Cloudflare account:

- Website: https://animasipar.augies270.workers.dev/
- API: https://animasipar-api.augies270.workers.dev/

The existing deployments, API secret, and D1 binding ID were preserved. Website Worker and API Worker were successfully deployed from GitHub Actions run #50705114718 on 21 December 2026. Deployment logs confirm the website URL and that the API Worker is connected to the existing D1 resource through its configured binding.

The D1 resource itself has not been renamed or migrated. Its data and ID remain intact. A separately backed-up export/import is required before replacing its resource name. See [Deployment Identity](DEPLOYMENT_IDENTITY.md).

## Live D1 observations

An earlier check after deployment run #50705114718 reported v6 as partial because two `search_query_events` columns were missing. A fresh read-only check of the live `/api/v1/system/status` endpoint on 21 December 2026 now reports:

- Database: **connected**.
- v6: **ready, 23 of 23** tables, with no missing columns reported by the Worker readiness validator.
- v7 runtime: **ready, 6 of 6** tables.
- v8: **ready, 19 of 19** tables.
- v10 documentation metadata: **ready, 16 of 16** checked columns.
- R2 media archive: **disabled**, as intended while avoiding additional service costs.

This current runtime result supersedes the earlier partial v6 observation for readiness purposes. It does not prove which exact migration or manual operation supplied the previously missing columns. The readiness validator also is not a complete audit of every column, index, foreign key, or migration-history entry in the production database. A complete table-by-table contract audit remains a separate task.

Migration `0011_repair_search_query_event_columns.sql` is committed to `main` through PR #11. Its execution history has not been independently confirmed; do not rerun it blindly.

## Migration-history reconciliation (26 December 2026)

The repository's [Production Migration Runbook](PRODUCTION_MIGRATION_RUNBOOK.md) records that the production D1 database received the following operations on 21 December 2026:

- The production-only preflight `LIVE_D1_PREPARE_0006.sql` was run once.
- Migrations `0006` through `0010` were reported successful.
- The runbook records 84 total tables (82 application tables and 2 SQLite system tables) after those operations.
- The runbook explicitly says not to rerun the production-only preflight.

This is an operator-recorded migration history, not an independently re-read D1 migration ledger or a fresh DDL inspection in this review. It supersedes any earlier wording that implied migration `0006` had never been applied. **Do not rerun `LIVE_D1_PREPARE_0006.sql` or migrations `0006`–`0010` on production as a troubleshooting step.**

Migration `0011` is a separate case: the runbook and implementation notes do not independently establish its execution history. Inspect the live columns and migration history before deciding whether any action is needed. The readiness response dated 21 December 2026 reported the required `search_query_events` columns present, so do not apply `0011` blindly.

## Schema compatibility caution

The existing production database includes table names that may overlap semantically with the newer v6 schema. These are candidate equivalents, not confirmed replacements. Do not rename, drop, overwrite, or blindly copy between them.

**Do not rerun the complete v6 migration against production.** The runbook records that it was already applied on 21 December 2026.

Although the migration is additive and uses `CREATE TABLE IF NOT EXISTS`, it can create parallel tables when an earlier table already serves a similar purpose. That could split existing records across two schemas and leave the API reading an empty table.

Use the read-only query [01_LIVE_SCHEMA_COMPATIBILITY.sql](../database/checks/01_LIVE_SCHEMA_COMPATIBILITY.sql) in the D1 Console and inspect the returned `sqlite_master.sql` definitions. The query returns DDL only, not user records, and performs no writes. Its purpose is now to audit the resulting live schema and legacy-table overlaps, not to decide whether to rerun v6.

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
