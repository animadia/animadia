# AnimaSipar Baseline Review

## Scope

This document records the current source and production baseline for AnimaSipar. It separates source-level capability from features verified in live production.

## Product identity

- The public product name and all visible interface branding are **AnimaSipar**.
- The public homepage, Admin, Visual Editor, and API system identity use AnimaSipar.
- Deployment resource names and public URLs are being aligned to the same identity.
- Do not publish product naming history or alternate brand spellings.

## Account and interface baseline

- The account model has exactly four roles: `consumer`, `creator`, `studio`, and `community`.
- Animator and Kreator are represented by the combined `creator` type.
- The five-account trusted-device limit is not a separate account role.
- The deployed public site is the static HTML entry point. The React source is retained as a reference and is not the production website entry point.
- The supplied Visual Editor is version 5; its documented structural editing limitations remain.

## Archive baseline

The master workbook reports 587 final records. The static website JSON contains 548 records. Normalized exact-title matching finds 547 shared records, 40 workbook-only titles, and one website-only title. The source workbook remains unchanged. See `ARCHIVE_RECONCILIATION.md` and the CSV/JSON reconciliation outputs.

## Database and implementation baseline

- The v6 migration declares 23 additional tables.
- The API Worker uses six v7 runtime tables.
- Production D1 previously reported v6 as partial, with 6 of 23 required tables present.
- The latest live status endpoint must be queried after each deployment.
- Schema presence is not proof of a complete feature workflow.

## Automated checks

Run:

```bash
python scripts/audit_source.py
```

The script checks Worker JavaScript syntax, inline JavaScript syntax in all three HTML pages, the 23 v6 and six v7 migration table declarations, local SQLite execution of both migrations, the account selector, public brand labels, and the archive comparison baseline.

The checks are source-snapshot checks only. They do not verify live D1 schema, actual Worker bindings, deployed URLs, account security, or end-to-end browser behavior.
