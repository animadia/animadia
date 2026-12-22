# AnimaSipar Data Model and Integrity

## Database principles

The supplied package uses Cloudflare D1. Production D1 must be treated as an existing data store. Back up before every schema change, test on a copy, use ordered additive migrations, and never run an initial schema against populated production data.

## Supplied v6 migration

The migration file creates 23 tables: `film_media_assignments`, `film_video_embeds`, `site_editor_blocks`, `site_editor_revisions`, `external_film_ratings`, `external_film_rating_snapshots`, `film_view_events`, `film_popularity_windows`, `search_query_events`, `search_suggestion_stats`, `comment_reactions`, `contribution_claims`, `people_name_aliases`, `organization_verification_requests`, `organization_memberships`, `film_edit_permissions`, `profile_posts`, `profile_post_media`, `documentation_entries`, `documentation_media`, `user_password_credentials`, `user_sessions`, and `trusted_device_accounts`.

## Worker v1 runtime tables

The supplied API Worker references six `v7_*` tables: `v7_external_ratings`, `v7_film_media`, `v7_rating_summary`, `v7_search_events`, `v7_site_ratings`, and `v7_view_events`. The v1 notes say the Worker creates them automatically. Their exact table DDL and indexes have been extracted into `database/migrations/0007_worker_v1_runtime_tables.sql`, with a check query at `database/checks/03_VERIFY_WORKER_V1_TABLES.sql`. This makes the runtime-created schema visible in version control; it does not authorize blindly applying the migration. Verify live D1, back up, and compare before applying. The Worker retains its `CREATE TABLE IF NOT EXISTS` fallback for compatibility.

## Workbook archive

The source workbook contains 587 rows on `Tabel Final`, numbered 1–587. The `FILM_MASTER_DB` sheet has 587 source records. The accompanying status says `d1_film_id` is unmapped and records remain `needs_review`/`draft`. `PEMISAH - Belum Yakin` is a separate candidate list and must not be merged into the final archive automatically.

A source record is not proof that the film already exists in D1 or is safe to publish. Preserve raw source fields and provenance. Do not infer creator identities, split collective names, or promote draft/needs_review records without evidence.

## Safe matching workflow

1. Preserve the original source row and source attribution.
2. Normalize title text only in a matching field; never overwrite the source title.
3. Search existing D1 records using title, year, creator, organization, and source evidence.
4. Classify exact/likely/ambiguous/no match.
5. Assign `d1_film_id` only after review.
6. Insert a new canonical film only when it is established as a new record.
7. Keep raw credits and organization text until mapped to canonical entities.
8. Retain duplicates, rejected candidates, and uncertainty with audit notes.

## Required follow-up

Add a complete migration ledger, schema snapshot, backup/restore procedure, pre/post checks, tests for foreign keys/uniqueness/authorization, and a mapping report that accounts for all 587 source records.


## Public catalogue visibility gates

A film appears in the public catalogue only when all three conditions are true:

- `publication_status = 'published'`
- `verification_status = 'verified'`
- `archived_at IS NULL`

A linked poster is returned to the public website only when its media asset is not archived and `approval_status = 'approved'`. External poster URLs added through Admin are intentionally created with an initial `approval_status = 'pending'` and must pass the media review queue. This does not imply that the film record itself is unpublished.

The Admin film list includes drafts, review-pending records, and archived records. Its public-ready count must therefore be calculated from the three film visibility conditions above, not from publication status alone.


## Consistent public film access

The public eligibility rule applies to every film-facing public endpoint, not just the catalogue list. Individual detail, media, video, external-rating, documentation, credit, comment, and reaction routes must not expose a film that is unverified, unpublished, or archived. Studio-profile film lists and studio discovery derived from film credits use the same eligibility conditions.
