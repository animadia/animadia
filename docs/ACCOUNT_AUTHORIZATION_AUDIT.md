# Account Authorization and Identity Claim Audit

**Review date:** 26 December 2026; reconciled with `main` on 28 December 2026  
**Scope:** Static source review of `api/animasipar-api-worker-system-v1.js`. Findings other than A-01 were not re-reviewed during reconciliation.  
**Status:** Source-level review only. This is not a penetration test, production database inspection, or end-to-end certification.

## Executive summary

The Worker contains meaningful account-level controls: server-side sessions, CSRF checks on state-changing authenticated routes, verified-account gates for organization actions, organization membership checks, direct content permissions, and Admin-protected review routes.

The review found that archive identity resolution returned the first exact name match (A-01). The source now binds a claim only when exactly one person or organization matches. This is covered by `scripts/check_archive_identity.mjs`; it has not been verified against live D1.

No production data, migration, secret, or deployment was changed during this review.

## Findings

### A-01: Exact-name identity resolution was ambiguous (fixed in source)

**Priority:** High  
**Evidence in source:** `v8ArchiveIdentity(db, fullName)`; `/api/v1/auth/name-check`; `/api/v1/auth/signup`; Admin account/claim review in `handleAdmin`.

**Original finding.** The resolver searched the `people` table first and then `organizations`. For each table it uses case-insensitive exact-name matching with `LIMIT 1`. It does not establish that the match is unique across all candidate people and organizations. If duplicate person names exist, or a person's name is identical to an organization's name, the resolver can attach a claim to whichever row is returned first.

When an Admin later verifies a claim, the review handler uses the claim's stored `entity_type` and `entity_id` to update the matching person's or organization's verification state. The review screen therefore needs a reliable identity binding, not just a name match.

**Still open:** an ambiguous name now creates the account without any claim, so there is no queue in which an Admin can choose the right record. Items 4 and 5 below need that manual path.

**Original requirements:**
1. Resolve all exact candidates across both people and organizations.
2. If there is exactly one candidate, allow the claim to reference that candidate.
3. If there are zero candidates, use a separate manual identity-creation/review path.
4. If there are multiple candidates, do not attach the claim to any one entity automatically. Require an Admin to select the correct archive entity after reviewing supporting evidence.
5. Preserve the submitted name, source record, claimant account, reviewer, decision, and reviewer note in an attributable audit trail.
6. Add tests for duplicate people, person/organization name collisions, case differences, whitespace differences, aliases, and no-match submissions.

**Important implementation constraint:** inspect the live D1 schema and current UI contract before changing the claim table or API. The current claim path stores an entity reference at signup; do not assume that the column is nullable or make a production migration based only on Worker source.

### A-02: End-to-end authorization certification is still outstanding

**Priority:** High for release readiness  
**Evidence in source:** `v8Session`, `handleV8`, `handleAdmin`, and the organization/profile/contribution routes.

Source review shows these controls:

- Four canonical account types are enforced: `consumer`, `creator`, `studio`, and `community`.
- Authenticated writes generally require a valid session and CSRF token.
- Organization membership requests require a verified account.
- Only active organization owners/admins can process pending membership requests; the self-service route only grants `member` or `editor`, not `owner` or `admin`.
- Organization profile updates require an active owner/admin/editor membership or an active direct edit/manage permission.
- Organization posts use a similar membership or direct-permission check.
- Film-information contributions are restricted to verified studio/community accounts with an active organization membership, and an existing film requires direct film permission or an active editor-level membership in an organization linked to that film.
- Film-credit requests are restricted to creator accounts and enter a pending review state.
- Admin account, membership, permission, contribution, and claim-review routes are protected by the Admin API authorization check.

These are source observations, not proof that all browser flows, cookies, deployed Worker configuration, database constraints, and negative authorization cases work together correctly.

## Authorization QA matrix

Run these against a disposable test environment with test accounts and test archive records. Never use real claimant credentials or production identities for negative tests.

| Area | Positive test | Negative test |
|---|---|---|
| Account types | Create and sign in as consumer, creator, studio, and community | Reject unknown account types and attempts to use creator-only features from other types |
| Session | Restore a valid session, list trusted-device accounts, switch to a trusted account, and log out | Reject expired, revoked, wrong-device, and unknown sessions |
| CSRF | Authenticated profile, membership, permission, and contribution writes succeed with the valid token | Reject missing, stale, or incorrect CSRF tokens |
| Identity claim | Unique person and organization matches enter the review queue | Duplicate people and person/organization collisions never auto-bind to an arbitrary record |
| Claim review | Admin approval verifies only the explicitly reviewed entity and records reviewer details | Non-admin cannot review; a claim cannot be applied to a different account or entity |
| Organization membership | Verified user requests membership; owner/admin approves as member/editor | Unverified user cannot request; unrelated user/editor cannot approve; self-service cannot grant owner/admin |
| Organization profile | Owner/admin/editor or explicitly permitted editor updates the linked profile | Unrelated account, pending member, removed member, or view-only permission cannot update |
| Organization posts | Authorized organization member posts to the selected organization | A user cannot post to another organization by changing `organization_id` |
| Film permissions | Verified user requests access; Admin approves; authorized studio/community contribution is accepted for a linked film | Unverified user, consumer/creator account, unrelated organization, expired permission, or view-only permission cannot edit |
| Film credits | Creator submits a credit request; only approved credits become public | Other account types cannot submit; pending/rejected credits remain private |
| Admin review | Admin can review and decide claims, memberships, permissions, and contributions | Missing/invalid Admin API key cannot read or mutate Admin endpoints |
| Profile privacy | Public profile shows only intended public fields | Private account/session details and trusted-device data are never exposed through public profile routes |

## Release gates

Do not mark account authorization complete until:

- [x] A-01: ambiguous names no longer bind a claim automatically.
- [ ] A-01: add a manual review path for ambiguous names.
- [ ] The QA matrix passes in a disposable environment.
- [ ] Every protected write route has a negative test for unauthenticated and unauthorized callers.
- [ ] Role and permission revocation takes effect on the next request.
- [ ] Session expiry, revocation, device binding, and CSRF behavior are tested in supported browsers.
- [ ] Admin review decisions retain a durable reviewer identity and decision history.
- [ ] Live D1 schema, foreign keys, unique indexes, and migration ledger are checked read-only before any schema change.
- [ ] Production backup and restore readiness are independently confirmed before any production migration.

## Change-control note

This document supersedes the copy in draft PR #89. Keep PR #89 as a reference until this change is reviewed. Do not deploy, migrate production D1, activate R2, or change secrets as part of this review without separate explicit approval.
