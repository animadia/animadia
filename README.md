# AnimaSipar

**AnimaSipar** is an archive, discovery platform, and community network for animation works and the people and organizations behind them, initially focused on Indonesian animation.

## Public release

Public website: https://animasipar.augies270.workers.dev/  
API service: https://animasipar-api.augies270.workers.dev/  
Both existing Workers have been renamed in place and the public site is serving from the new address.

## Repository structure

- `website/` — public catalogue, Admin, and Visual Editor.
- `api/` — Cloudflare Worker API source and configuration.
- `database/migrations/` — ordered, additive D1 migrations.
- `database/checks/` — D1 pre-check and post-migration verification SQL.
- `source/` — retained React reference source.
- `data/source/` — preserved master archive workbook.
- `data/archive-reconciliation.*` — audit of 587 workbook records against the 548 embedded website records.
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
node --check api/animasipar-api-worker-system-v1.js
python scripts/audit_source.py
```

The audit is a source-snapshot check. It does not connect to Cloudflare or prove production D1 compatibility. Database migrations require a backup and a representative test copy before production use.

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
- [Licensing policy](docs/LICENSING_POLICY.md)
- [Deployment identity](docs/DEPLOYMENT_IDENTITY.md)
- [Repository and production migration plan](docs/MIGRATION_PLAN.md)
- [Baseline review](docs/BASELINE_REVIEW.md)
