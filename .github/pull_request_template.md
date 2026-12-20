## Summary
<!-- What changed and why? -->

## Scope
- [ ] Public website
- [ ] Admin
- [ ] Visual Editor
- [ ] API Worker
- [ ] D1 schema / migration
- [ ] Documentation
- [ ] Archive / source data

## Compatibility and data safety
- [ ] Existing UI and approved behavior are preserved.
- [ ] Four account types remain consumer, creator, studio, community.
- [ ] Legacy identifiers and browser storage keys remain compatible.
- [ ] No source workbook rows or archive records were silently removed or overwritten.
- [ ] No secrets or production credentials are included.

## Database changes
- [ ] No database change.
- [ ] Migration is additive and tested against a representative copy.
- [ ] Pre-check and post-check SQL are included.
- [ ] Production backup and recovery plan are documented.

## Validation
- [ ] \`node --check api/animasia-api-worker-system-v1.js\`
- [ ] \`python scripts/audit_source.py\`
- [ ] Additional tests (describe below).

## Deployment and verification
<!-- Distinguish build success from live feature/D1 verification. -->

## Screenshots / notes
<!-- Include when UI changes. -->
