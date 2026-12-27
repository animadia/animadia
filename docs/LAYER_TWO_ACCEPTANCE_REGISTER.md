# AnimaSipar Layer Two: Trusted Archive Acceptance Register

**Owner:** AnimaSipar project maintainers  
**Baseline reviewed:** 27 December 2026  
**Scope:** archive trust, evidence, verification, rights, correction history, and preservation safeguards.

This register is an acceptance contract, not a claim that every feature is complete. A gate is only complete when its evidence is linked here and the relevant tests pass. A schema declaration, source-code helper, or successful deployment alone is not proof of an operational workflow.

## Non-negotiable data rules

1. Never delete or silently overwrite evidence, provenance events, claim decisions, rights decisions, or editorial decisions.
2. Corrections create a new event that references the event it supersedes.
3. Verification of a person's identity does not prove that person owns copyright in every associated work.
4. A production credit, studio membership, profile claim, editorial permission, and copyright ownership are separate assertions.
5. Unknown rights status means unknown, not permission granted.
6. Public availability of a URL or document does not grant republication rights.
7. Existing catalogue records remain intact during reconciliation. Duplicates and conflicts are resolved with documented dispositions, not bulk deletion.
8. Production D1 changes require a reviewed migration, verified backup, staging test, compatibility check, and a recovery plan.

## Current repository evidence

| Capability | Evidence in repository | Current assessment |
|---|---|---|
| Append-only provenance schema | `database/migrations/0012_archive_provenance_ledger.sql` | Schema authored; production application not confirmed |
| Provenance migration regression test | `scripts/check_archive_provenance.py` | Automated local/CI test exists |
| Community source capture | `v8RecordProvenanceIfAvailable` in API Worker | Partial; conditional helper only, not a complete editorial evidence workflow |
| Account sessions and CSRF | `v8Session` and authentication routes | Implemented in source; end-to-end security certification still outstanding |
| Permission request workflow | `v8_permission_requests` and API routes | Partial; request path exists, complete decision/audit lifecycle needs verification |
| Identity claims | `v8_identity_claim_requests` and review routes | Partial; evidence, appeal, and durable decision-history coverage must be tested |
| Film credit requests | `v8_film_credit_requests` and review routes | Partial; must remain distinct from copyright ownership |
| Media rights metadata | `media_assets`, documentation rights fields, and Admin review queue | Partial; asset-specific evidence and takedown lifecycle need verification |
| D1 backup and restore | No verified restore drill recorded | Not accepted |
| Archive reconciliation | `docs/ARCHIVE_RECONCILIATION.md` | Historical baseline only; current disposition evidence required |

## Acceptance gates

### T2.1 - Database safety and recoverability (blocking)

- [ ] Read-only inventory of the live D1 schema, indexes, foreign keys, and migration ledger. A SELECT-only capture bundle is available at [07_LIVE_D1_SCHEMA_INVENTORY.sql](../database/checks/07_LIVE_D1_SCHEMA_INVENTORY.sql); production capture remains pending.
- [ ] Export a backup before any production schema or data change.
- [ ] Store a protected copy outside the production D1 database.
- [ ] Restore the export into a separate staging D1 database.
- [ ] Compare row counts and representative records after restore.
- [ ] Record backup timestamp, database identifier, export checksum, restore result, and operator.
- [ ] Document recovery steps and the explicit point at which a production change may proceed.

**Preflight:** [D1 Schema Preflight](D1_SCHEMA_PREFLIGHT.md). **Acceptance evidence:** dated live schema capture, backup manifest, checksum, staging restore log, schema comparison, and reviewer sign-off.

### T2.2 - Provenance and evidence lifecycle

- [ ] Every material factual claim can carry one or more sources.
- [ ] A source records URL or stable reference, title, publisher/creator, source type, publication date when known, access date, evidence summary, and rights status.
- [ ] Evidence records distinguish submitted, reviewed, corroborated, verified, disputed, and rejected states.
- [ ] Reviewer identity and decision rationale are recorded.
- [ ] Corrections append a superseding event; old evidence remains intact.
- [ ] Public views expose only evidence approved for public visibility.
- [ ] Missing or unavailable sources remain visibly uncertain rather than being silently removed.

**Acceptance evidence:** API tests, Admin/editor workflow test, public visibility test, and a sample audit trail for a non-sensitive test record.

### T2.3 - Identity, membership, and production credits

- [ ] Claiming an existing creator/studio/community record does not create a duplicate.
- [ ] Claim submissions collect evidence and distinguish identity evidence from authority to manage a profile.
- [ ] Review outcomes include approved, rejected, needs-information, and withdrawn/closed where appropriate.
- [ ] Rejections and later corrections retain the original decision history.
- [ ] Membership role changes and removals are attributable and timestamped.
- [ ] Production credits are role-specific and source-backed.
- [ ] A verified account or approved credit does not imply copyright ownership.
- [ ] Appeals or disputes have a documented route.

**Acceptance evidence:** duplicate-claim test, unauthorized profile-edit test, approval/rejection tests, and a credit-versus-rights boundary test.

### T2.4 - Copyright, licensing, and media publication

- [ ] Every poster, logo, image, video, document, and other media asset has its own source and rights record.
- [ ] Rights states distinguish unknown, permission granted, licensed, public domain, restricted, rejected, and not applicable where relevant.
- [ ] Permission evidence identifies the grantor, scope, media, allowed use, territory/duration if supplied, and date.
- [ ] Publication is blocked when the required permission/rights review is incomplete.
- [ ] Takedown requests can be received, reviewed, actioned, and appealed without erasing the audit trail.
- [ ] Replacing an asset archives the old reference and preserves its history.
- [ ] External embeds respect provider terms and do not imply ownership by AnimaSipar.

**Acceptance evidence:** per-media rights tests, publish-block test, takedown lifecycle test, and public attribution review.

### T2.5 - Editorial integrity and correction history

- [ ] Draft, review, verified, published, archived, disputed, and rejected states have clear transitions.
- [ ] Every privileged editorial action records actor, time, target, action, and reason.
- [ ] A public correction can be distinguished from a silent edit.
- [ ] Disputed facts are not presented as settled.
- [ ] Admin and Editor actions are server-authorized, not merely hidden in the interface.
- [ ] Sensitive evidence and private claimant details are not exposed through public APIs.

**Acceptance evidence:** role matrix, endpoint authorization tests, audit-log sample, and public/private response tests.

### T2.6 - Reconciliation and preservation

- [ ] The 587-record source workbook baseline is rechecked against the current canonical catalogue.
- [ ] Each source row receives a disposition: linked, new candidate, duplicate, conflict, incomplete, out of scope, or pending review.
- [ ] No automated import silently publishes or overwrites records.
- [ ] Export formats and field definitions are documented.
- [ ] Integrity checksums are available for preserved files.
- [ ] A second copy and restoration path are tested.
- [ ] The archive can be migrated without relying on one hosting provider.

**Acceptance evidence:** row-level reconciliation manifest, export sample, checksums, and restore/migration rehearsal.

## Work order and release policy

1. Complete T2.1 before production database writes.
2. Test existing authentication and authorization routes before extending account permissions.
3. Complete T2.2 provenance workflow before bulk archive reconciliation.
4. Complete T2.3 identity and credit boundaries before granting profile-management authority.
5. Complete T2.4 rights review before publishing or migrating additional media.
6. Complete T2.5 audit history and visibility tests across Admin and Editor.
7. Complete T2.6 reconciliation and preservation rehearsal.

Each implementation should be delivered in a small pull request with regression tests. CI success is necessary but not sufficient: production backup, staging, and manual workflow evidence remain separate acceptance requirements.

## Explicitly not authorized by this register

- Applying migration 0012 or any other migration to production D1.
- Bulk importing the workbook or changing existing film publication states.
- Deleting records judged to be duplicates without a reviewed merge/disposition.
- Assigning copyright ownership based only on an account claim, profile verification, studio credit, or production credit.
- Enabling public access to internal evidence or claimant documents.
- Enabling public media storage before rights review and recovery controls are tested.
