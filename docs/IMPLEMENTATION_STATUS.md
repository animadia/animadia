# AnimaSipar Implementation Status

**Last status-document review:** 27 December 2026.  
**Master plan:** [AnimaSipar Master Improvement Plan](ANIMASIPAR_MASTER_IMPROVEMENT_PLAN.md).  
**Trusted archive gates:** [Layer Two Acceptance Register](LAYER_TWO_ACCEPTANCE_REGISTER.md).  
**D1 recovery procedure:** [Backup and Restore Runbook](D1_BACKUP_RESTORE_RUNBOOK.md).  
**Important:** Production observations later in this document are historical unless explicitly dated and rechecked. They are not a live check of current Cloudflare configuration or D1.

## Current work-control baseline

- T2.1 has a read-only D1 schema inventory bundle and automated SELECT-only guard in branch `d1-readonly-schema-preflight`. The SQL has not been run against production; live schema capture, backup export, and staging restore remain pending.
- Source review identified that migration 0010 contains 16 unguarded `ALTER TABLE ... ADD COLUMN` operations and migration 0011 is explicitly one-time. Neither may be rerun without checking live column existence.

- The repository now has a formal acceptance register for the trusted-archive layer and a guarded D1 backup/restore runbook.
- The API source contains account sessions, CSRF checks, identity-claim and permission-request routes, film-credit requests, media-rights metadata, and a conditional provenance helper. These are source-level capabilities, not end-to-end certification.
- Provenance migration 0012 and its isolated SQLite regression test exist. Production application of migration 0012 is **not confirmed**.
- GitHub Actions validation passed for main commit `68eef82f25e2f69730b63f062a0783792c50e530` on 27 December 2026. This does not prove production D1 state or account workflow correctness.
- No production D1 migration, bulk import, or data rewrite was performed for this status update.
- The latest repository inspection found that the 587-record reconciliation baseline and multiple historical production observations still require fresh verification.

## Immediate next work

1. Perform a read-only production D1 schema and migration-history inventory.
2. Execute a protected backup and restore rehearsal against a separate staging D1 database.
3. Complete endpoint-by-endpoint authorization and visibility tests for accounts, claims, credits, and media.
4. Extend provenance from its conditional helper into a reviewed API/Admin workflow.
5. Complete asset-specific rights, takedown, and decision-history tests.
6. Reconcile all source workbook rows with explicit dispositions.

Do not mark any gate complete until its code, tests, and required operational evidence exist. See the [Layer Two Acceptance Register](LAYER_TWO_ACCEPTANCE_REGISTER.md) for the acceptance criteria.

**Baseline:** 20 December 2026. This status combines source-package review, GitHub repository inspection, and live API observations. It is not an end-to-end production certification.

## Repository and deployment

| Area | State |
|---|---|
| Repository namespace | Repository content uses AnimaSipar; GitHub account/repository URL settings are managed separately |
| Product identity | AnimaSipar |
| Public website Worker | `animasipar`, renamed in place; https://animasipar.augies270.workers.dev/ verified serving the site |
| API Worker | `animasipar-api`, renamed in place; https://animasipar-api.augies270.workers.dev/ verified healthy |
| Worker GitHub Builds | Both integrations remain connected to the production branch; site root `/`, API root `api` |
| API deploy command | `npx wrangler deploy` |
| Latest source validation | Repository source/integrity checks passed on the identity-cleanup branch |
| Post-cleanup production build | Pending PR merge and Cloudflare build verification |
| API D1 binding | `DB` still points to the same existing production database ID; D1 data has not been copied or altered |
| D1 resource name | Still requires a separate data-preserving export/import; no in-place rename is available |
| R2 media binding | Not present at last inspection; Worker upload endpoint returns 501 when unavailable |
| Cron trigger | Not configured at last inspection |
| Production schema migration | Not completed; do not apply v6 blindly |

## Source structure

- Public website: `website/index.html`
- Admin: `website/admin.html`
- Visual Editor: `website/editor.html`
- React reference: `source/App.tsx` (reference source; not the published static page input)
- API Worker source/configuration: `api/`
- D1 migrations: `database/migrations/`
- Read-only schema checks: `database/checks/`
- Master workbook: `data/source/`

## Verified source and archive facts

- Worker source reports AnimaSipar - Sistem v1 and API version system-v1.0.0.
- Worker source uses D1 binding DB (with legacy ID fallback).
- Worker source includes a fallback to create six v7 runtime tables using CREATE TABLE IF NOT EXISTS.
- The v6 migration declares 23 tables.
- The workbook Tabel Final contains 587 records numbered 1–587.
- The workbook FILM_MASTER_DB contains 587 source records; d1_film_id is unmapped in the supplied sample, with statuses including needs_review and draft.
- The embedded website catalogue contains 548 films. The reconciliation reports 547 shared titles, 40 workbook-only titles, and one site-only record.

## Public catalogue and Admin visibility
- Public film, organization, and event API responses now use a 10-minute edge cache for the main website origin. The browser keeps a 24-hour fallback cache for public catalogue responses; the Admin keeps a session-only fallback for film rows. This reduces repeated D1 reads and preserves the last successful poster/data payload during temporary D1 read-limit failures. D1 remains the source of truth; cached data is explicitly marked as potentially stale when API reads fail.

- The Admin film list now displays per-record publication and verification status, plus a whole-dataset count of public-eligible, draft, archived/inactive, and verification states. This is read-only UI guidance; it does not change publication status or D1 records.

- Admin film management lists D1 film rows regardless of publication status (up to 3,000 rows).
- The public film API `/api/v1/films` returns only rows with `publication_status='published'` and `archived_at IS NULL`. Draft and archived rows are deliberately excluded.
- A live read-only check on 21 December 2026 reported **200** public-eligible D1 film records. This count is not expected to equal the Admin total.
- The public page starts with its 548-title embedded legacy catalogue and merges eligible D1 films at runtime. Do not publish all Admin rows or overwrite the legacy catalogue merely to make the counts match.
- Runtime sync must complete its API requests and trigger a React refresh after merging; otherwise D1 rows can exist in the in-memory data array without appearing in the rendered catalogue.

## Production D1 state and caution

The live API status endpoint reports the six v7 runtime tables separately from the 23 v6 migration tables. This is a read-only sqlite_master check and does not create or alter tables.

A fresh read of the live `/api/v1/system/status` endpoint on 21 December 2026 reports D1 **connected**, v6 **ready: 23 of 23** with no validator-reported missing columns, v7 **ready: 6 of 6**, v8 **ready: 19 of 19**, and v10 documentation metadata **ready: 16 of 16**. This is the Worker readiness validator result, not a complete table-by-table DDL, index, foreign-key, or migration-history audit.

The production database also exposed candidate table names that may overlap semantically with the newer v6 schema. They have not been proven equivalent. **Do not run the complete v6 migration against production until their definitions, constraints, and row counts have been compared.**

Use [Production Schema Audit](PRODUCTION_SCHEMA_AUDIT.md) and [01_LIVE_SCHEMA_COMPATIBILITY.sql](../database/checks/01_LIVE_SCHEMA_COMPATIBILITY.sql) as the next inspection step. That SQL reads table definitions only and makes no changes.

## Supplied capabilities that still require verification

The source package describes catalogue/detail/directory/events/search/navigation, public API sync, Admin CRUD/import/export/archive handling, Visual Editor v5 and site_edits, theme persistence, server ratings, popularity/search suggestion surfaces, and selected Admin fields for banners/video/external ratings. These still require functional/integration tests; source notes alone are not proof that every feature works end to end.

## Partial or not implemented in supplied notes

| Feature | State |
|---|---|
| Full server authentication with Argon2id and secure sessions | Not implemented |
| Trusted-device five-account switching | Schema/design only |
| Creator claims and review workflow | Schema/design only |
| Studio/community verification and memberships | Schema/design only |
| Film edit permission/ACL workflow | Schema/design only |
| Complete multi-media write/upload workflow | Partial; R2 binding not present at last inspection |
| Popularity/search ingestion | Source implementation exists; runtime and scheduled behavior need verification |
| Comment reactions | Not implemented in supplied notes |
| Block editor, revision history, rollback | Not implemented; supplied editor remains v5 |
| Homepage banner carousel using stored banner map | Not implemented according to v1 notes |
| Automated external rating refresh | Must only use permitted provider access |

## Licensing

The repository software license is **MIT License** (root LICENSE). CC and Apache 2.0 are not selected. Third-party films, posters, trailers, logos, imported archive records, and contributor-submitted media remain subject to their own rights and permissions. See [Licensing Policy](LICENSING_POLICY.md).

## Repository quality gates

The repository includes:
- `AGENTS.md`: project-wide implementation, compatibility, database, security, and reporting rules.
- `CONTRIBUTING.md`: contributor workflow and local validation commands.
- `.github/workflows/validate.yml`: GitHub Actions checks on pull requests and pushes to `main`.
- `scripts/audit_source.py`: validates the preserved archive baseline, account types, migration declarations, MIT license selection, and AnimaSipar system identity.

## Known constraints

1. Resource names, public URLs, API origins, browser state keys, and object storage prefixes must be aligned in one controlled migration.
2. `website/index.html` embeds 548 films while the source workbook has 587. See [Archive Reconciliation](ARCHIVE_RECONCILIATION.md).
3. `source/App.tsx` is a reference source, not the published static page.
4. The v6 migration assumes exact base-schema column and foreign-key definitions. Presence of a table name alone does not prove compatibility.
5. The Worker includes a scheduled() handler, but a Cron trigger was not configured at the last Cloudflare settings inspection.

## Tests and checks

- Supplied workbook contents inspected.
- Workbook-to-site title reconciliation performed.
- Worker JavaScript syntax check passed on the imported source snapshot.
- v6 table declarations and v7 Worker table references enumerated.
- Local SQLite migration test passed.
- Live API status checked; v6 remains partial and v7 runtime is ready.

Not yet performed: production D1 schema compatibility query, production backup/restore test, database migration on a copy, browser rendering regression tests, authentication/security tests, Cron verification, and complete end-to-end workflow testing.
