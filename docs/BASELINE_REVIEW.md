# AnimaSipar Baseline Review

## Scope

Reviewed the uploaded `AnimaSia_Sistem_v1.zip` and prepared a repository import package. No live Cloudflare resource, production D1 database, or authenticated production website was changed.

## Source-preserving corrections in this import package

- At the original import snapshot, product-facing labels in the public website, Admin, Editor, and React reference used **Animadia**. The current product-facing name is **AnimaSipar**.
- The imported API source originally reported `Animadia - Sistem v1`; the current source identity is being updated to `AnimaSipar - Sistem v1`.
- The React reference account selector now matches the deployed static UI's four account types: `consumer`, `creator`, `studio`, and `community`.
- Old locally stored account labels remain readable through a compatibility label mapper.
- Existing browser storage keys, API hostnames, Worker/resource identifiers, globals, URL parameters, and R2 key prefixes are retained deliberately.
- The former package's conflicting v0/v1 setup notes are retained under `legacy/package-docs/`, while the new root documentation describes the current audited baseline.
- The v1 Worker's six runtime-created `v7_*` table definitions have been extracted into an additive, idempotent migration candidate (`0007_worker_v1_runtime_tables.sql`) with a verification query. This must be compared with live D1 before production use.

## Archive finding

The master workbook reports 587 final records. The static website JSON contains 548 records. Normalized exact-title matching finds 547 shared records, 40 workbook-only titles, and one website-only title (`Nussa (Film)`). The source workbook remains unchanged. See `ARCHIVE_RECONCILIATION.md` and the CSV/JSON reconciliation outputs.

## Automated checks

Run:

```bash
python scripts/audit_source.py
```

The script checks Worker JavaScript syntax, inline JavaScript syntax in all three HTML pages, the 23 v6 and six v7 migration table declarations, local SQLite execution of both migrations, the account selector, and the archive comparison baseline.

The checks are source-snapshot checks only. They do not verify live D1 schema, actual Worker bindings, deployed URLs, account security, or end-to-end browser behavior.
