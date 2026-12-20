# AnimaSipar repository instructions

These instructions apply to every code change in this repository, including changes made by AI coding agents.

## 1. Product identity and compatibility

- The public product name is **AnimaSipar**.
- Historical product names **AnimaSia** and **Animadia** may remain in provenance notes or old source snapshots. Do not rename Cloudflare Worker names, hostnames, D1 identifiers, API paths, browser storage keys, cookies, R2 object prefixes, or JavaScript globals unless a dedicated migration has been designed and verified.
- The existing website and API origins are currently:
  - `https://animasia.augies270.workers.dev`
  - `https://animasia-api.augies270.workers.dev`
- Do not rename the deployed Workers or D1 database as part of an ordinary feature change.

## 2. Product rules that must remain consistent

There are exactly four account types:

| Stored value | Product label |
|---|---|
| `consumer` | Penonton |
| `creator` | Kreator |
| `studio` | Studio / Rumah Produksi |
| `community` | Komunitas |

Animator is part of the `creator` account type. Do not introduce a separate animator account type. The maximum of five saved accounts on a trusted device is a device/account-switching limit, not another account type.

## 3. Source-of-truth map

- `website/index.html`: deployed public static website and its embedded archive snapshot.
- `website/admin.html`: deployed Admin interface.
- `website/editor.html`: deployed Visual Editor.
- `api/animasia-api-worker-system-v1.js`: production API Worker entry point.
- `api/wrangler.jsonc`: API Worker deployment configuration.
- `wrangler.jsonc` at repository root: public website Worker deployment configuration.
- `source/App.tsx`: retained React reference source. It is not the currently deployed public website entry point.
- `data/source/Animadia_Master_Data_Workbook_v3.xlsx`: preserved source workbook.
- `legacy/AnimaSia_Sistem_v1_original.zip`: preserved original source package.

Do not implement a feature only in the React reference when the deployed interface is the static HTML files. Keep reference-source changes aligned where useful, but never mistake the reference for the deployment target.

## 4. Preserve the existing product

- Extend the current website, Admin, and Editor UI. Do not replace the UI wholesale or redesign from zero unless explicitly requested.
- Preserve previously approved features, account choices, labels, fields, routes, interaction patterns, and stored data.
- Treat `docs/MASTER_REVISION_BASELINE.md` as the user's consolidated requirements inventory. Preserve all seven scope groups when making changes; do not silently omit an item or claim it is implemented without evidence.
- Before changing a visible component, inspect its current implementation and callers. Make the smallest coherent change that solves the request.
- Do not silently remove features to simplify an implementation.
- Keep desktop and mobile layouts usable. Prefer matching the existing style and component patterns.

## 5. Archive and data integrity

- The source workbook contains 587 records on `Tabel Final` and 587 records in `FILM_MASTER_DB`.
- The deployed HTML archive baseline contains 548 entries. The reconciliation identifies 40 workbook-only titles and one site-only legacy title, `Nussa (Film)`.
- These counts are an audited baseline, not permission to overwrite either source.
- Preserve all original workbook rows, identifiers, provenance, and review statuses.
- Do not bulk-import the 40 unmatched workbook titles or publish `draft` / `needs_review` rows without reconciliation and evidence.
- Keep source fields, canonical records, verification status, and publication status distinct.

## 6. Database and migration safety

- Production D1 is an existing data store, not an empty development database.
- Read `docs/PRODUCTION_SCHEMA_AUDIT.md`, `docs/DATA_MODEL.md`, and `docs/MIGRATION_PLAN.md` before changing database code or migrations.
- Never run the initial schema or blindly apply `0006_legacy_v6.sql` to production.
- Existing names such as `contributor_claims`, `organization_members`, `content_edit_permissions`, `account_sessions`, and `device_account_links` may overlap with newer schema names. They are not proven equivalents. Compare DDL, columns, indexes, foreign keys, and row counts before mapping.
- All production schema changes require a backup, a tested migration against a copy, pre-checks, post-checks, and a documented recovery plan.
- Prefer additive, forward-only migrations. Never use `DROP TABLE`, destructive rewrites, or bulk deletes as a shortcut.
- Do not change production data as part of a UI-only task.

## 7. Security

- Never commit API keys, tokens, passwords, cookies, private keys, or production secrets.
- Keep `ADMIN_API_KEY` in Cloudflare Worker Secrets, never in regular variables, source code, HTML, Git history, or docs.
- Validate and authorize every Admin write on the server. Hiding a button in the UI is not authorization.
- Use parameterized D1 queries. Do not concatenate user-controlled values into SQL identifiers or SQL statements.
- Avoid exposing schema, internal errors, private data, or secrets from public diagnostic endpoints.
- Preserve CORS restrictions and authentication checks unless the requested change explicitly requires a reviewed adjustment.

## 8. Licensing and third-party content

- The repository software license is **MIT License** in the root `LICENSE`.
- Keep source code and software components under MIT unless the repository owner explicitly requests a future license change.
- The MIT license does not establish ownership of third-party film materials, posters, trailers, footage, studio logos, trademarks, or user-submitted work.
- Preserve source, permission, attribution, and rights-status information for media and imported data. Do not imply that AnimaSipar relicenses materials it does not own.
- Do not introduce a repository-wide Creative Commons license for software or third-party archive material.

## 9. Validation required for changes

Run the checks relevant to the changed area. The baseline checks are:

```bash
node --check api/animasia-api-worker-system-v1.js
python scripts/audit_source.py
```

The GitHub Actions validation workflow also runs on pushes and pull requests to `main`.

For website changes:
- Validate inline JavaScript in the changed HTML.
- Preserve the embedded dataset unless the task explicitly changes archive data.
- Check all current links, UI actions, and API contracts touched by the change.

For API changes:
- Validate Worker syntax.
- Check affected routes, authorization, input validation, error handling, and CORS.
- Verify the exact D1 schema contract. Do not assume a matching table name proves matching columns.

For database changes:
- Test SQL locally and against a copy of the expected base schema.
- Include a migration check and a post-migration verification query.
- Never claim production migration success unless it was actually executed and verified.

## 10. Git and deployment workflow

- Work in a dedicated branch for a cohesive change.
- Inspect the current branch head and files before editing.
- Commit changes with a specific message and open a pull request to `main`.
- Review the diff and validation results before merging.
- Do not force-push or overwrite unrelated changes.
- Cloudflare Workers Builds deploys from GitHub. Verify the check run for the affected Worker after merging.
- A successful build proves deployment compilation, not database migration, feature correctness, or end-to-end production behavior.
- Update the relevant docs when behavior, schema, or deployment configuration changes.

## 11. Completion reporting

When reporting a task, distinguish clearly between:
- implemented in source,
- passed automated checks,
- merged to `main`,
- deployed to Cloudflare,
- verified against live D1,
- tested in the live browser.

Do not mark a feature as complete when only its schema, UI, or one endpoint exists. State any remaining dependency or verification requirement explicitly.
