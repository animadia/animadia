# AnimaSipar

**AnimaSipar** is an archive, discovery platform, and community network for animation works and the people and organizations behind them, initially focused on Indonesian animation.

## Public website

**Website publik AnimaSipar:** https://animasia.augies270.workers.dev/

The current public site still uses the existing Cloudflare Worker address. The hostname is intentionally retained as a compatibility identifier; it has not been renamed as part of the AnimaSipar brand update.

## Project identity

The supplied source package used the name **AnimaSia**, followed by **Animadia** as an intermediate brand. The current product name is **AnimaSipar**. This is a product/brand change, not permission to blindly rename deployed infrastructure. Existing API hostnames, Cloudflare Worker names, D1 identifiers, storage paths, browser storage keys, cookies, and JavaScript globals are retained as compatibility identifiers until a separate migration is tested.

## Repository baseline

This repository contains the current source snapshot from **AnimaSia Sistem v1**, with product-facing labels updated to AnimaSipar and baseline project documentation. The original ZIP and workbook are preserved for provenance.

### Structure

- `website/` — public catalogue, Admin, and Visual Editor static HTML.
- `api/` — Cloudflare Worker API. The legacy filename is intentionally preserved for continuity.
- `database/migrations/` — additive D1 migrations (`0006_legacy_v6.sql`, `0007_worker_v1_runtime_tables.sql`).
- `database/checks/` — D1 pre-check and post-migration verification SQL.
- `source/` — React reference source from the supplied package.
- `data/source/` — original master workbook, preserved without modification.
- `data/archive-reconciliation.*` — audit of 587 workbook records against the 548 embedded website records.
- `legacy/` — original ZIP and original package instructions for provenance.
- `docs/` — product requirements, decisions, data model, implementation status, and migration plan.

## Product account types

Exactly four account types are defined: `consumer` (Penonton), `creator` (Kreator, combining animator/creator), `studio` (Studio/Rumah Produksi), and `community` (Komunitas). The maximum of five saved accounts per device is a separate trusted-device switching limit, not a fifth account type.

## Non-negotiable maintenance rules

1. Preserve the existing website UI and user-approved revisions. Do not redesign from zero.
2. Preserve the original workbook and all 587 source records. Do not mass-import them without D1 matching and deduplication.
3. Keep raw source data, canonical records, verification status, and publication status separate.
4. Make database changes additive, backed up, and tested against a copy before production.
5. Never claim a feature is complete because a table or read endpoint exists.
6. Keep secrets out of source code, Git history, HTML, and workbooks.
7. Update the relevant documentation with each implementation change.

## First checks

Requirements: Node.js 18+ and Python 3.10+ for the audit helper.

```bash
node --check api/animasia-api-worker-system-v1.js
python scripts/audit_source.py
```

The audit is a source-snapshot check. It does not connect to Cloudflare or prove production D1 compatibility. The v7 migration is an extracted, idempotent copy of the Worker runtime table setup; inspect live D1 and back up before deciding whether to apply it.

## License

The repository's software and software-specific documentation use the **MIT License** in the root `LICENSE` file. The MIT license is not a blanket grant for third-party films, posters, trailers, logos, user-submitted media, or imported archive records. See [Licensing Policy](docs/LICENSING_POLICY.md) for the scope.

## Development and contribution

Read [AGENTS.md](AGENTS.md) for project-wide implementation rules and [CONTRIBUTING.md](CONTRIBUTING.md) for local validation, database safety, and pull request expectations.

## Documentation

- [Product specification](docs/PRODUCT_SPEC.md)
- [Master revision baseline](docs/MASTER_REVISION_BASELINE.md)
- [Decision log](docs/DECISIONS.md)
- [Data model and archive integrity](docs/DATA_MODEL.md)
- [Archive reconciliation](docs/ARCHIVE_RECONCILIATION.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md)
- [Production deployment and D1 schema audit](docs/PRODUCTION_SCHEMA_AUDIT.md)
- [Licensing policy (MIT)](docs/LICENSING_POLICY.md)
- [Repository and production migration plan](docs/MIGRATION_PLAN.md)
- [Baseline review](docs/BASELINE_REVIEW.md)
- [GitHub import guide](UPLOAD_TO_GITHUB.md)
