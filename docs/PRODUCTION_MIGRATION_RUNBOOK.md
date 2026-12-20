# AnimaSipar Production Migration Runbook

Pembaruan: 21 Desember 2026

Dokumen ini adalah urutan operasional untuk menyelesaikan migrasi database produksi. **Belum ada migrasi dalam runbook ini yang dijalankan pada database produksi.** Semua hasil audit produksi yang menjadi dasar dokumen ini dikumpulkan dengan SELECT dan PRAGMA saja.

## Target yang diaudit

- D1: database produksi yang ID-nya tercantum di bawah.
- Database ID: `f57550ac-a369-4c0e-9ff5-4c1a602f380c`
- Hasil inventaris: 46 tabel aplikasi (48 tabel jika dua tabel internal SQLite dihitung).
- Migrasi v6: 6 dari 23 tabel target sudah tersedia.
- Tabel dokumentasi `documentation_entries` dan `documentation_media` belum tersedia.
- Beberapa tabel dengan nama target sudah ada dari generasi skema sebelumnya dan memiliki nama kolom berbeda. Jangan menghapus atau menggantinya.

## Urutan yang wajib dipertahankan

1. **Siapkan pemulihan.** Ambil dan verifikasi backup / Time Travel restore point D1 sebelum menjalankan SQL. Pastikan restore point dapat dipilih pada database yang benar.
2. **Jalankan preflight satu kali.** Hanya pada D1 ID di atas dan hanya sebelum migrasi 0006: `database/migrations/LIVE_D1_PREPARE_0006.sql`. Script ini menambahkan kolom kompatibilitas ke tiga tabel lama (`film_view_events`, `film_popularity_windows`, `search_query_events`) dan menyalin nilai dari kolom legacy. Script ini tidak idempotent karena memakai `ALTER TABLE ADD COLUMN`; jangan jalankan ulang setelah berhasil.
3. **Jalankan migrasi 0006** (`database/migrations/0006_legacy_v6.sql`). Tabel yang belum ada akan dibuat; tabel lama dengan nama yang sama dipertahankan dan diperiksa kolomnya.
4. **Jalankan 0007, 0008, dan 0009** sesuai urutan nomor file.
5. **Jalankan 0010** terakhir. Migrasi ini membuat tabel dokumentasi dasar bila belum ada, kemudian menambahkan metadata dokumentasi dan video.
6. **Verifikasi setelah tiap tahap.** Gunakan `sqlite_master`, `PRAGMA table_info`, `PRAGMA foreign_key_check`, jumlah baris tabel penting, dan endpoint status Worker. Jangan melanjutkan tahap berikutnya jika ada error atau data count berubah tidak semestinya.
7. **Deploy Worker** hanya setelah semua migrasi lulus dan endpoint status menyatakan v6, v7, v8, serta metadata dokumentasi siap.

## Perhatian terhadap tabel lama

Ditemukan nama/struktur generasi lama seperti `account_sessions`, `device_account_links`, `organization_members`, `film_external_ratings`, dan `v7_external_ratings`. Migrasi baru menggunakan tabel lain seperti `user_sessions`, `trusted_device_accounts`, `organization_memberships`, dan `external_film_ratings`. Tabel lama tidak dihapus. Pemindahan atau penggabungan akun, izin, dan rating tidak boleh dilakukan dengan menyalin data secara buta; perlu pemetaan identitas dan aturan konflik yang disetujui.

## Status fitur eksternal

- R2 bucket dan binding Worker `MEDIA` belum terkonfigurasi pada audit terakhir. Upload langsung serta arsip biner otomatis tidak boleh dianggap aktif sebelum bucket dibuat, binding dipasang, dan uji upload/download lulus.
- Refresh rating otomatis IMDb/Letterboxd tetap `not_configured` sampai ada API/feed/mitra yang mengizinkan akses, kredensial, dan scheduler yang sah. Input snapshot manual bukan refresh otomatis.
- YouTube/Vimeo harus tetap sebagai embed/tautan sumber; jangan mengunduh video pihak ketiga.

## Aturan keselamatan

- Jangan pernah menjalankan script preflight pada database baru, database lain, atau setelah kolomnya sudah ditambahkan.
- Jangan menjalankan migrasi saat backup belum tersedia.
- Jangan deploy fitur akun baru saat endpoint v8 masih melaporkan skema belum siap.
- Jangan menandai proyek SIAP sampai uji end-to-end produksi berhasil untuk empat tipe akun, izin studio/komunitas, komentar dan reaksi, kontribusi, review Admin, dokumentasi/video, kalender, serta alur media.
