# Production deployment and D1 schema audit

**Inspection date:** 20 December 2026  
**Repository:** animadia/animadia  
**Production Worker:** animasia-api  
**D1 database:** animasia-database

## Verified deployment state

Cloudflare Workers Builds successfully completed the API Worker build from merge commit f9767b049b13a6fda823002a6ae70a74a9c3ed0a on main. This build redeployed the unchanged API Worker source as part of the repository deployment workflow.

- Build ID: 146e5384-8b4c-4085-845a-d0f9cb7aee2b
- Worker: animasia-api
- Version ID: 69ff89f0-b086-4681-8972-9a8d17ce9db4
- Build result: success
- Cloudflare D1 binding: DB -> animasia-database
- Production API URL: https://animasia-api.augies270.workers.dev

The Worker source reports the product name as **Animadia - Sistem v1**. The legacy Worker name, API hostname, database name, and browser/API identifiers remain unchanged for compatibility.

## D1 observations from production endpoints

The production /api/v1/db-check endpoint previously reported a connected database and these six v6 tables:

- film_media_assignments
- film_video_embeds
- film_view_events
- film_popularity_windows
- search_query_events
- comment_reactions

The production /api/v1/system/status response observed before the latest successful build reported v6 as **partial: 6 of 23 required tables**, with 17 missing. The live endpoint must be re-queried after deployment before treating that count as the current status.

The database also contains names that may represent earlier versions or related concepts:

| Existing name observed | v6 expected name | Required decision |
|---|---|---|
| contributor_claims | contribution_claims | Compare columns, keys, and records before mapping |
| organization_members | organization_memberships | Compare semantics and constraints |
| content_edit_permissions | film_edit_permissions | Compare scope and permission model |
| account_sessions | user_sessions | Compare token/session model and expiry fields |
| device_account_links | trusted_device_accounts | Compare trusted-device semantics and five-account limit |

These are candidate equivalents, not confirmed replacements. Do not rename, drop, overwrite, or blindly copy between them.

## Migration decision

**Do not run 0006_legacy_v6.sql against production yet.**

Although it is additive and uses CREATE TABLE IF NOT EXISTS, it can create parallel tables when an earlier table already serves a similar purpose. That could split existing records across two schemas and leave the API reading an empty table.

The next step is to run the read-only query in [01_LIVE_SCHEMA_COMPATIBILITY.sql](../database/checks/01_LIVE_SCHEMA_COMPATIBILITY.sql) in the D1 Console and inspect the returned sqlite_master.sql definitions. The query returns DDL only, not user records, and performs no writes.

After reviewing those definitions:

1. Confirm the base-table columns and foreign-key targets expected by migration v6.
2. Compare each candidate equivalent table above, including columns, unique indexes, foreign keys, and whether it contains records.
3. Decide table-by-table whether the API should use the existing table, whether a compatibility view is safe, or whether a new table is genuinely required.
4. Prepare a forward-only, additive migration with explicit data-preserving mapping where needed.
5. Take a D1 backup, test the exact migration against a copy, then run pre-checks and post-checks.

## Other production configuration notes

- The Worker source has a scheduled() handler, but no Cron trigger was configured at the last Cloudflare settings inspection. The scheduled rating recomputation and retention cleanup therefore need a Cron trigger before they can run periodically.
- The Worker source expects an R2 bucket binding named MEDIA for file uploads. Without it, the upload route deliberately returns HTTP 501 and the UI must use HTTPS external image URLs for now.
- CORS currently allows the existing website origin https://animasia.augies270.workers.dev. Preserve it until a coordinated domain migration is tested.
- Do not put admin keys, API tokens, or other secrets in source files or SQL audit outputs.

## Scope and limitations

The deployment build result is verified from GitHub's Cloudflare Workers check run. The D1 schema compatibility SQL has been committed to the working branch but has not been executed against production because the available browser connection is read-only and no D1 SQL execution interface is exposed to this session. No production schema has been changed by this audit.
