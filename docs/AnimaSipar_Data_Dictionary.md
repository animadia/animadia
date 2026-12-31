# AnimaSipar - Data Dictionary (DRAF, menunggu persetujuan pemilik)

Dibuat 31 Desember 2026 dari `data/source/AnimaSipar_Master_Data_Workbook_v3.xlsx`. Kolom disebut dengan **nama**, bukan hanya huruf.

## FILM_MASTER_DB (587 baris)

| Kolom | Nama | Terisi |
| --- | --- | --- |
| A | `source_record_key` | 587 |
| B | `d1_film_id` | 0 |
| C | `source_no` | 587 |
| D | `title` | 587 |
| E | `release_year` | 561 |
| F | `year_or_period_note` | 587 |
| G | `synopsis` | 0 |
| H | `production_category` | 0 |
| I | `source_category_raw` | 582 |
| J | `festival_or_path` | 587 |
| K | `creator_names_raw` | 437 |
| L | `organization_names_raw` | 477 |
| M | `trailer_reference_raw` | 33 |
| N | `trailer_url` | 0 |
| O | `official_watch_url` | 0 |
| P | `imdb_title_url` | 0 |
| Q | `letterboxd_film_url` | 0 |
| R | `other_rating_source_url` | 0 |
| S | `source_label` | 587 |
| T | `verification_status` | 587 |
| U | `publication_status` | 587 |
| V | `db_mapping_status` | 587 |
| W | `mapping_notes` | 587 |

## ORGANIZATIONS_MASTER (60 baris)

| Kolom | Nama | Terisi |
| --- | --- | --- |
| A | `source_record_key` | 60 |
| B | `organization_id` | 0 |
| C | `organization_name` | 60 |
| D | `organization_group` | 60 |
| E | `organization_type_raw` | 60 |
| F | `city_or_base_raw` | 32 |
| G | `official_website_or_social` | 0 |
| H | `notes_raw` | 36 |
| I | `source_sheet` | 60 |
| J | `verification_status` | 60 |
| K | `db_mapping_status` | 60 |
| L | `review_note` | 60 |

## Orang dan kredit (berkas CSV, belum ada di database)

- `PERSON_MASTER`: person_id, nama_asli, nama_lain, link_sosial, sumber_url, verification_status, catatan
- `FILM_CREDITS`: film_id, judul, tahun, person_id, nama, role_code, role_label, urutan, sumber_url, verification_status, catatan

## Aturan klasifikasi v2.1 (ringkas)

- `production_category` = Format + Teknik (opsional) + maksimal 2 Sifat + " — " + Jalur.
- Organisasi (`organization_names_raw` -> nama baru): sama persis dengan `ORGANIZATIONS_MASTER`. Tipe: Organisasi, Studio, Kampus, SMK, Komunitas, Independen.
- Kreator (`creator_names_raw` -> nama baru): kontributor kreatif terbukti, nama lengkap, dengan peran.
- TA Kampus / TA SMK adalah Jalur, bukan tipe organisasi.
- Bukti kurang: `needs_review`. Kolom mentah tidak ditimpa.

## Belum diputuskan

- Huruf G/J/I pada prompt tidak cocok dengan huruf kolom `FILM_MASTER_DB`. Usulan: H `production_category`, L organisasi, K kreator.
