# Contributing to AnimaSipar

Thank you for helping build AnimaSipar, an archive and community network for animation works and the people and organizations behind them.

## Before making changes

Read:

- [Repository instructions](AGENTS.md)
- [Product specification](docs/PRODUCT_SPEC.md)
- [Master revision baseline](docs/MASTER_REVISION_BASELINE.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md)
- [Production schema audit](docs/PRODUCTION_SCHEMA_AUDIT.md)

## Development principles

1. Extend the existing product. Do not replace established screens or remove approved features without an explicit request.
2. Use the four canonical account types only: `consumer`, `creator`, `studio`, and `community`.
3. Preserve old infrastructure identifiers and browser storage keys until a compatibility migration is planned.
4. Preserve the master workbook and existing archive rows. Resolve records before importing or publishing.
5. Keep database migrations additive, tested, and backed up.
6. Keep credentials and production secrets out of Git.

## Local validation

Requirements: Node.js and Python 3.

```bash
node --check api/animasipar-api-worker-system-v1.js
python scripts/audit_source.py
```

GitHub Actions runs the same baseline checks on pull requests and pushes to `main`.

## Database changes

A schema change must include:
- the migration SQL,
- a read-only or non-destructive pre-check,
- a post-migration verification query,
- a test against a representative database copy,
- a rollback or forward-recovery note.

Do not execute a migration in production merely because it is present in the repository. Review live D1 definitions and data first.

## Pull request expectations

Every pull request should state:
- what changed and why,
- which screens, API routes, or tables are affected,
- whether existing UI or stored data changes,
- checks actually performed,
- deployment and production verification status,
- any remaining limitation.

The root [MIT License](LICENSE) applies to the repository's software. It does not grant rights to third-party films, posters, trailers, logos, trademarks, or user-submitted media.
