# Animadia Licensing Policy (Draft)

**Status: proposal only. No new Creative Commons license has been applied by this document.**

This draft separates the legal treatment of software, original archive/database material, and third-party works. The current repository still contains the root MIT License. Do not interpret this draft as replacing that license or relicensing existing contributions.

## Why a single Creative Commons license should not cover the whole repository

Creative Commons recommends against using CC licenses for software. Software-specific licenses address source-code distribution and related software rights more directly. CC licenses are intended for creative works and can also be used for databases. See the official CC FAQ and License Chooser:

- https://creativecommons.org/faq/
- https://creativecommons.org/chooser/

## Proposed license layers

| Material | Proposed treatment | Notes |
|---|---|---|
| Application source code, API Worker, scripts, and software components | Keep MIT | Retain the existing software license rather than replacing it with CC. |
| Original Animadia documentation, original editorial text, and original database compilation/metadata that Animadia has the rights to license | Consider CC BY 4.0 | Requires attribution. Allows commercial reuse and adaptations. It must not be applied to rows or fields whose rights are not held by Animadia. |
| Contributions submitted by studios, creators, communities, or users | Separate contributor terms | Obtain an explicit, documented license grant before publishing or sublicensing contributions. Do not assume that submitting a file transfers copyright. |
| Film posters, stills, trailers, film footage, studio logos, screenshots, and other third-party materials | Keep each item under its actual rights/license status | A repository-wide CC license must not imply Animadia owns or relicenses these assets. Logos and trademarks should not be blanket-licensed under CC. |
| Animadia name, logo, and brand marks | Separate trademark/brand rules | A CC copyright license is not a trademark permission. |

## Choosing the CC terms for original data and documentation

The current recommendation for original archive metadata and documentation is **CC BY 4.0**, provided the goal is broad educational, research, cultural, and commercial reuse with attribution.

- **CC BY 4.0**: allows sharing and adaptation, including commercially, with attribution.
- **CC BY-SA 4.0**: also allows commercial reuse, but adaptations must use the same or a compatible license.
- **CC BY-NC 4.0 / CC BY-NC-SA 4.0**: restricts reuse to noncommercial purposes. This may prevent some institutions, publishers, data services, or commercial partners from reusing the material.
- **CC BY-ND 4.0**: does not allow distribution of adapted versions, which is usually a poor fit for reusable archive metadata.

Official license summaries:
- https://creativecommons.org/licenses/by/4.0/
- https://creativecommons.org/licenses/by-sa/4.0/
- https://creativecommons.org/licenses/by-nc/4.0/
- https://creativecommons.org/licenses/by-nc-sa/4.0/
- https://creativecommons.org/licenses/by-nd/4.0/

Creative Commons confirms that its 4.0 licenses can cover applicable sui generis database rights. It also cautions against using NC or ND terms for databases intended for scholarly or scientific use. The scope of any license must still be limited to rights actually held by the licensor.

## Required safeguards before changing the effective license

1. Confirm which assets and database fields are original Animadia material and which are sourced from third parties.
2. Preserve source attribution and rights/provenance metadata for every imported poster, still, trailer, logo, and other media asset.
3. Confirm the rights holder for the original workbook and repository documentation. The fact that a file is in the repository does not prove that Animadia owns all included rights.
4. Decide whether the dataset/documentation should be CC BY 4.0, CC BY-SA 4.0, or another specific CC 4.0 license.
5. Add the selected CC legal code and human-readable attribution instructions only for the defined content/data scope.
6. Update the website/API metadata and contributor terms so that users can identify what is and is not covered.
7. Do not purport to change the license on previously submitted third-party or contributor-owned materials without a valid rights grant.

## Current effective status

- Root `LICENSE`: MIT License, unchanged.
- Content/data CC license: not yet selected or applied.
- Third-party archive media: remains governed by its respective rights/license status.
- Contributor license grant: requires a separate, explicit policy and terms.

This draft is an engineering and product policy proposal, not legal advice. Obtain legal review before publishing license terms that affect contributor submissions or third-party content.
