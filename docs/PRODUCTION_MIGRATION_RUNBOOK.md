# AnimaSipar Production Migration Runbook

Pembaruan: 21 Desember 2026

Dokumen ini mencatat hasil migrasi produksi yang benar-benar dijalankan dan diverifikasi, serta urutan pemulihan bila migrasi perlu diulang pada lingkungan lain.

## Target produksi

- D1 database ID: `f57550ac-a369-4c0e-9ff5-4c1a602f380c`
- Time Travel: aktif, retensi 7 hari.
- Bookmark sebelum preflight/migrasi: `000000aa-00000000-00005147-505463f1aa59ff9c654cd2e0c9232044`
- R2: belum diaktifkan dan belum ada bucket pada saat audit.

## Hasil migrasi produksi 21 Desember 2026

| Tahap | Hasil | Catatan |
|---|---|---|
| Preflight kompatibilitas | Berhasil | 13 statement; kolom kompatibilitas ditambahkan pada `film_view_events`, `film_popularity_windows`, `search_query_events`. Ketiga tabel berisi 0 baris sebelum/sesudah. |
| 0006 legacy v6 | Berhasil | 23/23 tabel target tersedia; 17 tabel aplikasi baru dibuat; total tabel aplikasi 46 menjadi 63. |
| 0007 runtime v7 | Berhasil | 6/6 tabel v7 tersedia. Semuanya sudah ada sebelum migrasi ini, sehingga `CREATE IF NOT EXISTS` tidak membuat duplikat. |
| 0008 akun/profil/kontribusi | Berhasil | 13 tabel v8 dibuat. |
| 0009 hak akses/organisasi/reaksi | Berhasil | 6 tabel v8/v9 dibuat. |
| 0010 dokumentasi/video | Berhasil | 16 kolom metadata dan 2 indeks dibuat/terverifikasi; jumlah baris tiga tabel tetap 0. |

Hasil akhir setelah 0009/0010: 84 tabel total (82 tabel aplikasi + 2 tabel sistem). Seluruh 4 tabel inti `films`, `organizations`, `app_users`, `people` tetap tersedia. Tidak ada tabel lama yang dihapus. Tidak ada deploy Worker yang dilakukan oleh rangkaian migrasi ini.

## Urutan migrasi untuk lingkungan lain

Untuk lingkungan staging/baru, jangan gunakan preflight produksi khusus. Audit skema terlebih dahulu dan terapkan migrasi standar sesuai urutan:

1. Verifikasi backup/restore point yang dapat dipulihkan.
2. Pada database produksi target yang diaudit saja, `LIVE_D1_PREPARE_0006.sql` sudah dijalankan satu kali. **Jangan jalankan ulang** dan jangan terapkan file ini pada database baru/lingkungan lain.
3. Terapkan `0006_legacy_v6.sql`.
4. Terapkan `0007_worker_v1_runtime_tables.sql`.
5. Terapkan `0008_accounts_profiles_contributions_media.sql`.
6. Terapkan `0009_account_access_control.sql`.
7. Terapkan `0010_documentation_video_metadata.sql`.
8. Verifikasi dengan `sqlite_master`, `PRAGMA table_info`, `PRAGMA foreign_key_check`, jumlah baris tabel penting, dan endpoint `/api/v1/system/status`.

## Perhatian terhadap tabel lama

Nama/struktur generasi lama seperti `account_sessions`, `device_account_links`, `organization_members`, `organization_memberships`, `film_external_ratings`, `external_film_ratings`, `profile_access_grants`, `user_sessions`, dan `trusted_device_accounts` tetap dipertahankan. Tabel legacy tidak otomatis dipindahkan atau digabung ke tabel v8. Jangan menyalin akun, sesi, izin, atau rating secara buta; perlu pemetaan identitas dan aturan konflik yang disetujui.

## Status fitur eksternal

- R2 belum diaktifkan dan belum ada bucket. Upload file lokal dan arsip biner otomatis belum aktif karena binding Worker `MEDIA` belum dipasang.
- Refresh rating otomatis IMDb/Letterboxd tetap `not_configured` sampai tersedia API/feed/mitra yang mengizinkan akses, kredensial, scheduler, dan pengujian. Snapshot manual bukan refresh otomatis.
- YouTube/Vimeo tetap berupa embed/tautan sumber; jangan mengunduh video pihak ketiga.
- PR #10 sudah digabung ke main melalui squash commit 0e99a68c3fe66b84a9eb29b21663bd5aab625e72. Workflow deploy manual `.github/workflows/deploy-cloudflare.yml` berhasil dijalankan pada 21 Desember 2026 melalui run #50705114718. Preflight, deployment Website Worker, dan deployment API Worker semuanya berstatus `success`.

## Deploy tanpa layanan otomatisasi berbayar

Repository memiliki workflow manual `.github/workflows/deploy-cloudflare.yml`. Workflow ini:
- menjalankan preflight sintaks, konfigurasi Wrangler, dan audit arsip;
- memakai GitHub Actions standar, tanpa TinyFish atau layanan otomasi browser berbayar;
- menawarkan target `both`, `website`, atau `api`;
- berhenti lebih awal jika GitHub Actions secret `CLOUDFLARE_API_TOKEN` belum tersedia;
- mengambil account ID dari konfigurasi workflow dan tidak meminta token lewat chat;
- tidak berjalan otomatis pada setiap push. Deploy baru terjadi setelah workflow dijalankan manual.

Workflow sudah berhasil dijalankan pada 21 Desember 2026 setelah secret `CLOUDFLARE_API_TOKEN` tersedia. Token tetap harus disimpan sebagai GitHub Actions secret, bukan di source code, file konfigurasi, atau percakapan.

## Status deployment dan penyelesaian

Migrasi database selesai, PR #10 sudah digabung, dan Website Worker serta API Worker sudah berhasil di-deploy ke Cloudflare pada run #50705114718. Website Worker `animasipar` terbit dengan version ID `ce1c2406-7538-4245-a0f3-7b3fb1848087`; API Worker `animasipar-api` terbit dengan version ID `8f45f38d-7a34-4065-b67f-c3240a718433` dan log deploy mengonfirmasi binding `env.DB` menuju D1 `nama produk terdahulu-database`. Endpoint publik belum berhasil diverifikasi dari sesi audit lokal. Workflow kini memiliki job smoke test untuk memastikan homepage merespons HTTP 200 dan `/api/v1/system/status` mengembalikan `ok: true`; jalankan ulang workflow dengan target `both` agar pemeriksaan otomatis tersebut berjalan. Setelah smoke test lulus, lanjutkan uji end-to-end login empat tipe akun, permission, kontribusi/moderasi, dokumentasi/video, kalender, dan Admin/Editor. R2 belum diaktifkan; jangan mengaktifkan bucket atau layanan yang berpotensi menimbulkan biaya tanpa persetujuan. Jangan menyebut proyek SIAP sebelum seluruh pengujian tersebut lulus.
