# Archive Provenance Ledger (D1 v12)

## Purpose

The provenance ledger records where an archive assertion came from, when a source was checked, what evidence was observed, and how the source or rights status was reviewed. It is separate from a film's descriptive fields and separate from the account that submitted a claim.

## Safety model

- Migration `0012_archive_provenance_ledger.sql` is additive. It creates a new table, indexes, and immutability triggers; it does not alter or backfill existing film, person, organization, or event rows.
- The ledger is append-only. Corrections and new findings are recorded as new events, optionally linked with `supersedes_event_id`.
- A source being recorded does not mean the related archive item is verified or publicly visible.
- `visibility='internal'` is the default. Public exposure must be implemented only through a reviewed API query with an explicit policy.
- Rights status is metadata, not a licence grant. An external source URL does not grant permission to reproduce its media.
- The ledger stores concise evidence summaries, not copies of copyrighted source material or sensitive identity documents.

## Event workflow

1. A contributor or archivist records a source and the exact archive entity it supports.
2. The source is checked and its access date is recorded.
3. A reviewer evaluates corroboration, identity, and rights separately.
4. A correction creates a new event and points to the event it supersedes.
5. Public display, if enabled later, must filter to `visibility='public'` and apply the archive's publication and verification rules independently.

## Apply procedure

Do not run this migration directly against production before a backup and staging test.

1. Export/backup the existing D1 database.
2. Apply this exact migration to a staging copy.
3. Run `database/checks/06_VERIFY_ARCHIVE_PROVENANCE.sql`.
4. Test that inserts succeed and UPDATE/DELETE are rejected by the triggers.
5. Confirm existing archive counts and the v6-v10 readiness checks are unchanged.
6. Only then schedule production migration and record its execution in the deployment log.

## Current implementation boundary

This migration establishes the storage contract only. No production D1 migration has been run, no existing record has been backfilled, and no public API or user-facing form is enabled by this commit. Those must be added and tested as a separate vertical slice before the ledger is presented as an operational feature.
