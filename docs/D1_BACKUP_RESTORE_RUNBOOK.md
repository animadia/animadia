# D1 Backup and Restore Runbook

**Status:** procedure drafted; no production backup or restore is certified by this document.  
**Applies to:** AnimaSipar Cloudflare D1 databases.

## Safety principles

- Never test a restore against the production database.
- Never treat a successful export as proof that restoration works.
- Keep exports outside the source repository. Database exports may contain personal data, credentials, private notes, and unpublished contributions.
- Restrict access to backup files. Do not commit them, attach them to public issues, or place them in public GitHub artifacts.
- Do not run schema migrations as part of a backup exercise.
- Record the exact database name and ID before operating. A name alone is not a sufficient identity check.

## Before a backup

1. Identify the production D1 database from the Cloudflare dashboard and repository Worker binding. Confirm the database ID matches the expected production resource.
2. Record the date/time in UTC, operator, database name, database ID, and current Git commit.
3. Check whether an import, editorial batch, or migration is in progress. Coordinate a quiet window where practical.
4. Create a private working directory with restricted access and sufficient free space.
5. Confirm the Wrangler account is authenticated to the intended Cloudflare account.

## Export

Use the current Wrangler D1 export command documented for the installed Wrangler version. Export the intended database in remote mode to a file outside the repository.

Illustrative command shape (confirm flags with `npx wrangler d1 export --help` before running):

```sh
npx wrangler d1 export <PRODUCTION_DATABASE_NAME> --remote --output=<PRIVATE_BACKUP_PATH>
```

Do not paste credentials, database contents, or private export data into chat, GitHub issues, or logs.

## Verify and protect the export

1. Confirm the export command completed successfully and the file is non-empty.
2. Calculate a SHA-256 checksum and store it in a separate backup manifest.
3. Record file size and checksum, but do not expose the backup itself.
4. Copy the backup to a second protected location outside the production account where policy permits.
5. Confirm access controls and retention policy for both copies.

Example checksum command:

```sh
sha256sum <PRIVATE_BACKUP_PATH>
```

## Restore rehearsal (staging only)

1. Create or select a separate staging D1 database. Confirm its database ID is not the production ID.
2. Verify the backup checksum before restore.
3. Restore/import the SQL export into the staging database using the Wrangler command supported by the installed version. Check `npx wrangler d1 execute --help` first.
4. Run the repository's read-only schema checks against staging.
5. Compare table names, table definitions, index definitions, foreign keys, and row counts with the export/source manifest.
6. Test representative records without exposing personal or private fields.
7. Record any unsupported objects, import warnings, or differences.

Illustrative import command shape for a separate staging database only:

```sh
npx wrangler d1 execute <STAGING_DATABASE_NAME> --remote --file=<PRIVATE_BACKUP_PATH>
```

Never replace `<STAGING_DATABASE_NAME>` with the production database for a rehearsal.

## Restore acceptance

A restore rehearsal passes only when:

- The staging database is confirmed to be a different resource from production.
- Import completes without unresolved errors.
- Expected tables, indexes, and foreign keys are present.
- Critical row counts match the backup manifest, allowing only documented engine-generated differences.
- Representative catalogue, account, contribution, and media metadata checks pass.
- The restored database can be queried by a staging Worker without pointing production traffic at it.

## Production recovery

A production restore is a separate incident/change procedure, not an extension of the rehearsal. It requires:
- Incident/change record and explicit approval.
- A fresh backup of the current production state where possible.
- Confirmation of the target database ID and expected data-loss window.
- A documented traffic cutover/rollback plan.
- Verification after recovery and an incident report.

Do not overwrite or delete the existing production database as an exploratory step.

## Backup manifest template

| Field | Value |
|---|---|
| Backup ID | |
| Created at (UTC) | |
| Operator | |
| Git commit | |
| Database name | |
| Database ID | |
| Export file location (private) | |
| File size | |
| SHA-256 | |
| Secondary copy verified | |
| Staging database name/ID | |
| Restore result | |
| Schema check result | |
| Row-count comparison | |
| Reviewer | |
| Exceptions / follow-up | |

## Current AnimaSipar status

As of this runbook's creation, the repository contains read-only D1 schema checks, but there is no recorded, independently verified production export plus staging restore rehearsal. Therefore backup/restore remains **not accepted**. No production D1 operation is authorized by this runbook.
