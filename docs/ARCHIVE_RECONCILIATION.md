# Archive Reconciliation: Workbook vs Website

**Source workbook:** `data/source/AnimaSipar_Master_Data_Workbook_v3.xlsx`
**Static website source:** `website/index.html`
**Comparison:** normalized exact title comparison (Unicode NFKC, whitespace collapse, case-insensitive).

## Result

| Measure | Count |
|---|---:|
| Workbook `Tabel Final` records | **587** |
| Embedded static website records | **548** |
| Exact title overlap | **547** |
| Workbook records absent from embedded website data | **40** |
| Website-only legacy title | **1** |

The 587-record workbook does not currently match the 548-record embedded website catalogue. The website data contains `Nussa (Film)`, which does not appear in the workbook's final list. Forty workbook titles are absent from the embedded site JSON. Do not overwrite either source until the mismatch is reviewed.

## Workbook titles missing from embedded website data

See `data/archive-reconciliation.csv` for source numbers. The missing records are:

- 548. My Father is a Fish
- 549. Pecicilan
- 550. Moon Again
- 551. Catastrophe
- 552. Pemecah Sistem
- 553. Sepasang Sepatu di Depan Pintu
- 554. Obscured
- 555. Cenderawasih
- 556. FANA
- 557. Garis Awal
- 558. Juna Juno
- 559. Glovoice
- 560. Tutup Mata
- 561. Pongo
- 562. Houpa The Golden Step
- 563. Morlo
- 564. Piki Puku
- 565. Chandraga
- 566. Heart Smith
- 567. Secret Morphs
- 568. From Beans to Batter
- 569. Soulmate
- 570. Lovestruck Workout
- 571. Penyesalan
- 572. Pancarona
- 573. Lalawora
- 574. Amber and One Thousand Rooms
- 575. The Brave
- 576. Jack and Jun
- 577. Babyblues
- 578. Overwork
- 579. Dé Badung
- 580. Catty Picture
- 581. What Do We Do When We D1e
- 582. Teruntukmu, Juli yang letih
- 583. Dengan Mata Memandang
- 584. Bergabung
- 585. Tinta
- 586. Sepeda
- 587. Pancing

## Website-only legacy title

- `Nussa (Film)` — present in embedded website data but not in the current workbook final list. Preserve it pending source review; do not delete automatically.

## Interpretation

This is a record-set mismatch, not proof that every missing title should be imported into D1. Some may be absent because the static catalogue snapshot predates the workbook; matching and publication rules still apply. The next step is a reviewed reconciliation that checks each source record against existing D1 data and the static website dataset.
