ANIMASIA - SISTEM v0
Paket kerja website + API + migrasi D1 v6

STRUKTUR PAKET
- website/index.html: UI AnimaSia yang dipertahankan dari Visual Editor v5; judul paket diperbarui dan pilihan akun diselaraskan ke empat tipe v6.
- website/admin.html: Admin CRUD, impor/ekspor Excel, upload gambar (R2 opsional), dan pemeriksaan status migrasi D1 v6.
- website/editor.html: Visual Editor v5 yang tetap memakai site_edits.
- api/animasia-api-worker-system-v0.js: API v5 dipertahankan dan diperluas dengan pemeriksaan skema v6 serta endpoint baca v6.
- database/00_CHECK_D1_BASE_TABLES.sql: pemeriksaan tabel inti yang harus sudah ada.
- database/AnimaSia_D1_Migration_v6.sql: file SQL v6 yang diunggah, dipertahankan sebagai migrasi additive.
- database/02_VERIFY_D1_MIGRATION_V6.sql: pemeriksaan 23 tabel hasil migrasi.
- workbook/AnimaSia_Master_Data_Workbook_v3.xlsx: workbook v3 terbaru dari unggahan.
- docs/AnimaSia_Rancangan_Fitur_v6.md: spesifikasi produk dan data v6.
- source/App.tsx: sumber komponen React untuk referensi; bukan file yang perlu diunggah ke Worker statis.

PENTING TENTANG VERSI INI
Sistem v0 adalah paket dasar yang menyatukan UI terdahulu, API Worker, dan migrasi database v6. Ini bukan klaim bahwa seluruh roadmap v6 sudah aktif.

Fitur yang tetap aktif dari basis v5:
- Website katalog, halaman detail, direktori, festival/acara, profil lokal, pencarian dan navigasi.
- Sinkronisasi baca dari endpoint publik API v5 (film, organisasi, event) dan site edits.
- Admin CRUD untuk film, organisasi, festival/acara; impor dan ekspor Excel; pengarsipan; poster/logo URL atau R2 upload.
- Visual Editor untuk teks, link, gambar, style, posisi X/Y, hide/reset, undo/redo, dan publikasi site_edits.

Penyesuaian Sistem v0:
- Pilihan tipe akun menjadi empat: Penonton (consumer), Kreator (creator; gabungan animator/kreator), Studio/Rumah Produksi (studio), Komunitas (community).
- Tipe akun pada homepage masih berupa profil lokal untuk prototipe; belum berarti autentikasi server aktif.
- Admin menampilkan pemeriksaan status 23 tabel migrasi D1 v6.
- API menyediakan /api/v1/system/status dan endpoint baca untuk media, video, rating eksternal, dokumentasi, popularitas, dan saran pencarian.

BELUM DIIMPLEMENTASIKAN SEBAGAI FITUR PRODUKSI
- Autentikasi server lengkap Argon2id, sesi Secure/HttpOnly/SameSite, account switching lima akun melalui trusted_device_accounts.
- Workflow menulis/memoderasi klaim kreator, verifikasi organisasi, membership, dan izin edit film.
- Upload multi-media dan video embed dari UI Admin/Visual Editor; tabel dan endpoint bacanya sudah disiapkan, tetapi alur tulisnya belum.
- Pencatatan view dan agregasi popularitas dua jam; tabel pembaca siap, scheduler/pipeline pencatat belum dibuat.
- Pencatatan query pencarian dan agregasi saran; endpoint baca siap, pipeline pengisian belum dibuat.
- Rating eksternal otomatis/terjadwal; tidak boleh scraping tanpa izin/API yang diperbolehkan.
- Reaksi komentar dari server; skema tersedia, endpoint tulis/autentikasi belum dibuat.
- Block editor v6 dengan revision history dan rollback; editor yang disertakan tetap editor visual v5.

URUTAN PEMASANGAN
0. Jangan hapus Worker atau D1 yang sekarang. Buat backup D1 terlebih dahulu.
1. Buka D1 > animasia-database > Console. Jalankan isi database/00_CHECK_D1_BASE_TABLES.sql. Semua tabel harus READY. Jika ada MISSING, jangan lanjut migrasi.
2. Jalankan seluruh isi database/AnimaSia_D1_Migration_v6.sql satu kali. Ini migrasi tambahan, tidak berisi DROP TABLE atau DELETE.
3. Jalankan database/02_VERIFY_D1_MIGRATION_V6.sql. Pastikan 23 tabel READY.
4. Buka Worker animasia-api > Edit code. Ganti kode Worker dengan api/animasia-api-worker-system-v0.js. Pertahankan binding D1 bernama DB (atau ID) ke animasia-database dan secret ADMIN_API_KEY. Pertahankan binding R2 MEDIA jika sudah ada. Deploy.
5. Periksa https://animasia-api.augies270.workers.dev/health. Versi harus system-v0.1.0.
6. Periksa https://animasia-api.augies270.workers.dev/api/v1/system/status. migration_v6.status harus ready, present 23, required 23.
7. Buka Worker website animasia (BUKAN animasia-api) > Deployments > New deployment > Upload static files. Unggah tiga file dari folder website: index.html, admin.html, editor.html. Deploy.
8. Buka website dan lakukan hard refresh Ctrl+Shift+R.
9. Buka /admin.html, masukkan ADMIN_API_KEY, Hubungkan. Panel pemeriksaan D1 v6 harus menunjukkan 23/23 tabel.

JANGAN LAKUKAN
- Jangan jalankan ulang 01_schema.sql pada D1 yang sudah berisi data.
- Jangan import 587 film sebagai data baru massal. Workbook menandai d1_film_id kosong/belum dicocokkan dan memerlukan deduplikasi/mapping lebih dahulu.
- Jangan menganggap needs_review atau draft sebagai data publik terverifikasi.
- Jangan masukkan ADMIN_API_KEY, password, hash, token, cookie, atau email privat ke workbook atau HTML.
- Jangan membagikan ADMIN_API_KEY melalui chat.

URL DEPLOYMENT YANG SUDAH PERNAH DIPAKAI
Website: https://animasia.augies270.workers.dev/
Admin: https://animasia.augies270.workers.dev/admin.html
Visual Editor: https://animasia.augies270.workers.dev/editor.html
API health: https://animasia-api.augies270.workers.dev/health
API schema status: https://animasia-api.augies270.workers.dev/api/v1/system/status

Catatan: API v0 mempertahankan endpoint yang dipakai UI/Admin v5. Endpoint v6 tambahan hanya membaca data setelah migrasi; fitur tulis dan autentikasi v6 belum aktif.
