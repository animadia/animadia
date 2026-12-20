# AnimaSipar Repository and Production Migration Plan

## Phase 1 — Source recovery

- Import the entire supplied Sistem v1 source package.
- Preserve the original ZIP and workbook.
- Record hashes so imports can be checked against the supplied files.
- Treat the current HTML as the deployed source snapshot; treat React source as reference unless deployment evidence says otherwise.

## Phase 2 — Product rename and compatibility

- Update visible product copy and titles to AnimaSipar.
- Preserve old Worker hosts, API paths, D1 identifiers, storage prefixes, cookies, localStorage keys, and JS global names until compatibility is planned.
- Audit every remaining former-name occurrence and label it product text or intentional compatibility identifier.
- Do not rename Cloudflare resources or change API origins until production references and DNS/deployment flow are confirmed.

## Phase 3 — Catalogue reconciliation

- Resolve the 587 workbook vs 548 embedded website dataset mismatch.
- Review the 40 missing titles and the site-only `Nussa (Film)` record.
- Match each source record to existing D1 records before any import.
- Keep source, canonical, verification, and publication data distinct.

## Phase 4 — Reproducible checks

- Add source syntax checks and HTML/script checks.
- Test SQL against a copy of the existing base schema.
- Check UI/API contract for every path called by the static pages.
- Add tests for account types, permissions, validation, and publication state.
- Compare current visual UI with the revised output before merging.

## Phase 5 — Database contract

- Inspect live D1 schema and data before changing SQL.
- Recover original/base migration history.
- Compare v6 output to live tables.
- Extract the six `v7_*` runtime table definitions from Worker source into a controlled migration only after review.
- Add backups, pre/post checks, and documented forward-fix/rollback.

## Phase 6 — Product implementation

Prioritize preserving existing flows, then complete authentication/account switching, creator claims, organization verification/membership/ACL, full media/video workflows, server metrics, and the block editor with revisions/rollback. Every feature requires UI, API, authorization, DB migration, tests, and docs.

## Phase 7 — Safe deployment

Confirm Worker/D1/R2 bindings, domains, and cron configuration. Back up D1. Deploy to staging/preview. Run public UI, Admin, API, auth, and DB smoke tests. Keep the previous Worker version and a recovery procedure. This plan does not authorize destructive production changes.
