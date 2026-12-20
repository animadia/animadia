# AnimaSipar Deployment Identity

## Required naming

All public and operational resources should use one product identity.

| Resource | Required name |
|---|---|
| Public website Worker | `animasipar` |
| API Worker | `animasipar-api` |
| Production D1 database | `animasipar-database` |
| Public website | Publish the exact Workers or custom-domain URL after deployment verification |
| API origin | Publish the exact API URL after deployment verification |

## Current verified state

- The website Worker is now named `animasipar` and serves at `https://animasipar.augies270.workers.dev/`.
- The API Worker is now named `animasipar-api` and serves at `https://animasipar-api.augies270.workers.dev/`.
- Both Worker names were changed in place. Deployment history, the encrypted admin secret, and the existing D1 binding ID were preserved.
- The D1 resource name remains a separate migration item because the dashboard has no in-place rename control. Its existing data and ID have not been modified.

## Coordinated migration

1. Inspect current Worker deployments, domains, Git integration, D1 binding, environment variables, and secrets.
2. Rename each supported Worker resource in the Cloudflare dashboard. Do not rely on changing the Wrangler `name` field alone to rename an existing resource.
3. Preserve the existing D1 database ID and contents if the provider allows an in-place resource rename. If a replacement database is required, export and back up the current database, import into the replacement, compare table definitions and row counts, then switch the Worker binding. Never create an empty database and point production at it.
4. Update Wrangler configurations, API origins, CORS allowlists, health/status labels, and deployment integrations only after the real resource URLs and bindings are confirmed.
5. Migrate browser-local data and media object keys only with verified copy/dual-read behavior. Preserve accounts, ratings, comments, history, and editor drafts.
6. Deploy and smoke-test the public homepage, Admin, Visual Editor, API status, API database connection, media routes, and existing D1 records.
7. Update README, release metadata, repository links, and deployment documentation with the verified public URLs.

## Completion standard

A resource rename is complete only after the Cloudflare dashboard shows the new resource name and a fresh request succeeds at the new URL. A GitHub merge or successful source build alone is not proof of a live resource rename.
