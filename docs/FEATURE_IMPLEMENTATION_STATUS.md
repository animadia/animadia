# AnimaSipar - Status Implementasi Fitur

**Pembaruan:** 21 Desember 2026  
**Tujuan:** daftar kontrol implementasi agar kebutuhan proyek tidak hilang saat revisi. Dokumen ini membedakan kode yang sudah ada, perubahan yang baru berada di PR, dan fitur yang masih belum terhubung. Skema D1 produksi untuk migrasi v6 sampai v10 sudah diterapkan dan diverifikasi pada 21 Desember 2026. Kode fitur PR #10 tetap belum aktif di website sampai PR digabung, Worker dideploy, dan uji end-to-end produksi lulus.

## Arti status

- **Sudah ada di main:** kode tersedia pada branch produksi saat ini; tetap perlu uji regresi setelah perubahan.
- **Siap di PR #10:** kode ada di branch fitur dan pemeriksaan otomatis lulus; status merge/deploy tetap dipisahkan dari kesiapan skema D1.
- **Sebagian:** skema atau sebagian alur tersedia, tetapi UI, API, izin, atau pengujian end-to-end belum lengkap.
- **Terblokir:** membutuhkan konfigurasi atau keputusan eksternal sebelum dapat aktif.
- **Belum dikerjakan:** belum ada implementasi yang dapat diverifikasi.

## 1. Website publik dan navigasi

| Kebutuhan | Status | Catatan |
|---|---|---|
| Homepage dengan banner/featured, Populer, Terbaru, Terakhir Dilihat, Segera di Bioskop, dan kreator | Sudah ada di main | Jaga seluruh bagian saat memperbarui satu halaman. |
| Katalog film: pencarian, filter, periode tahun, pengurutan | Sudah ada di main | Saran pencarian terhubung ke runtime v7. |
| Detail film: informasi produksi, kredit, trailer, rating, dokumentasi, diskusi | Sebagian | Informasi dasar/rating/diskusi ada; pengelolaan dokumentasi dan beberapa media belum end-to-end. |
| Direktori Studio, Rumah Produksi, Komunitas, Sekolah, dan Kampus | Sudah ada di main | Tetap pertahankan pengelompokan dan profil organisasi. |
| Festival: Terbaru/Populer, Coming Soon, Arsip, Perlu Verifikasi | Sudah ada di main | Form kontribusi festival tambahan berada di PR #10. |
| Tema terang/gelap dan navigasi mobile horizontal yang tetap terlihat | Sudah ada di main | Tidak diganti menjadi hamburger atau drawer. |
| Lebar halaman, tooltip direktori, logo poster, grid terpusat, dan arah navigasi v5 | Sudah ada di main | Revisi baru tidak boleh menghapus keputusan visual yang sudah disetujui. |

## 2. Arsip film, media, video, dan dokumentasi

| Kebutuhan | Status | Catatan |
|---|---|---|
| Perubahan poster/banner hanya untuk film yang dipilih | Sudah ada di main | Perbaikan scoped media editor masuk melalui PR #8. Katalog dan detail menggunakan media key yang sama. |
| Slot poster, banner, backdrop, still, gallery, thumbnail | Sebagian | Skema media assignment tersedia; alur pengelolaan seluruh slot belum terbukti lengkap dari Admin sampai tampilan publik. |
| Metadata media: alt, caption, kredit, pemegang hak, lisensi, sumber, status review, urutan | Sebagian | Metadata media tersedia pada skema/media Admin, tetapi perlu audit untuk memastikan konsisten di semua slot. |
| Banyak video untuk teaser, trailer, full film, clip, BTS, interview, making-of, dokumentasi | Siap di PR #10; skema D1 siap | Tab Admin Video Film dan API multi-video ada di PR #10; migrasi v6/v10 sudah diterapkan di D1. Tetap menunggu merge/deploy dan uji end-to-end. File video tetap berada di penyedia asal, bukan diunduh. |
| Dokumentasi film berupa teks, gambar, GIF, video, PDF, dan tautan | Sebagian, siap di PR #10; skema D1 siap | Migrasi v6/v10 sudah diterapkan di D1 dan seluruh metadata sumber/hak penggunaan tersedia. Admin/API ada di PR #10. Tamu dapat mengusulkan dokumentasi; setelah disetujui Admin, kiriman menjadi draft sampai hak penggunaan dan verifikasi lengkap. Unggah berkas lokal/galeri banyak lampiran masih menunggu R2 dan UI lanjutan. |
| Sumber, kredit, izin, dan status publikasi dokumentasi | Skema D1 siap; kode siap di PR #10 | Metadata migrasi 0010 sudah diterapkan di D1. API publik hanya mengirim dokumentasi verified + published dengan hak penggunaan yang disetujui setelah Worker PR #10 dideploy. |

## 3. Akun, profil, otorisasi, dan komunitas

| Kebutuhan | Status | Catatan |
|---|---|---|
| Empat tipe akun: Penonton, Kreator, Studio, Komunitas | Skema D1 siap; kode siap di PR #10 | Tabel v8 sudah diterapkan di D1 produksi. Alur belum aktif di website sampai merge/deploy dan uji login selesai. Tidak boleh mengembalikan Animator sebagai jenis terpisah. |
| Autentikasi server, Argon2id, cookie aman, CSRF, sesi server | Skema D1 siap; kode siap di PR #10 | Tabel akun/sesi/kredensial sudah diterapkan di D1. Uji keamanan dan login nyata masih diperlukan setelah deploy. Jangan gunakan localStorage sebagai sumber identitas/password. |
| Maksimal lima akun tersimpan per perangkat tepercaya dan account switcher dengan avatar | Skema D1 siap; kode siap di PR #10 | Tabel perangkat tepercaya sudah tersedia di D1; uji switch account setelah deploy. Password tidak ditampilkan ke Admin. |
| Klaim identitas arsip dan badge verifikasi | Siap di PR #10 | Persetujuan Admin diperlukan sebelum klaim dianggap resmi. |
| Profil publik `@username`, bio, avatar, cover, tautan sosial, postingan | Skema D1 siap; kode siap di PR #10 | Tabel profil dan postingan tersedia di D1. Profil publik perlu uji setelah deploy; avatar/cover upload menunggu R2. |
| Profil organisasi, tautan sosial, postingan organisasi, dan keanggotaan | Sebagian | Permintaan anggota/izin edit dan tabel profil organisasi tersedia dalam PR; integrasi seluruh aksi/publikasi masih perlu diuji. |
| Peran anggota dan izin edit per film/arsip | Sebagian | Jalur permintaan izin dan review Admin tersedia di PR #10; perlu pengujian foreign key dan otorisasi dengan akun nyata di staging. |
| Komentar pengunjung dan balasan | Siap di PR #10 | Komentar yang belum berstatus verifikasi masuk antrean moderasi. Like/dislike tersimpan di D1 dengan satu reaksi aktif per akun atau pengunjung pada tiap komentar. |
| Like/dislike komentar, satu reaksi aktif per akun/pengunjung per komentar | Siap di PR #10 | Satu reaksi aktif per aktor/komentar, tersimpan di D1; menekan reaksi yang sama membatalkannya. |
| Kontribusi/koreksi data, profil, dan informasi/jadwal festival dengan antrean review | Siap di PR #10 | Hasil yang belum disetujui tidak boleh ditampilkan sebagai data resmi. |

## 4. Rating, popularitas, dan pencarian

| Kebutuhan | Status | Catatan |
|---|---|---|
| Rating asli AnimaSipar disimpan di server | Sudah ada di main | Runtime v7 menyimpan satu rating aktif per pengunjung dan menghitung ringkasan. |
| Populer berdasarkan jendela berjalan dua jam | Sudah ada di main | Endpoint runtime v7 menghitung pengunjung unik dalam dua jam terakhir. |
| Saran pencarian dari kueri agregat | Sudah ada di main | Kueri pendek dan berulang dipakai sebagai saran; data sensitif/URL tidak dicatat sebagai saran. |
| Terakhir Dilihat terpisah dari Populer | Sebagian | Pastikan riwayat perangkat/pengguna tidak disamakan dengan statistik populer. |
| Snapshot rating IMDb dan Letterboxd beserta riwayat | Siap di PR #10 untuk input manual | Admin dapat menyimpan snapshot manual, URL sumber, jumlah suara, skala asli, nilai normalisasi /5, dan riwayat; halaman detail menampilkan snapshot eksternal terpisah dari rating AnimaSipar. |
| Refresh eksternal sekitar lima jam | Terblokir / belum dikerjakan | Kolom interval disiapkan (5 jam), tetapi status tetap `not_configured`. Otomatisasi baru boleh diaktifkan setelah tersedia API/feed/mitra yang mengizinkan akses, kredensial, scheduler, dan pengujian. |

## 5. Kalender dan tanggal

| Kebutuhan | Status | Catatan |
|---|---|---|
| Date-picker untuk semua input tanggal yang relevan | Sebagian | Kalender sudah digunakan pada formulir publik dan Admin; audit semua field tanggal tetap diperlukan. |
| Overlay kalender tidak menambah tinggi halaman | Siap di PR #10 | Perbaikan memakai portal/fixed overlay, mengukur visual viewport, membatasi tinggi, dan membuka ke atas/bawah sesuai ruang. Sudah mencakup kalender umum, formulir publik, dan Admin. |
| Tanggal/jam, zona waktu, periode publikasi, dan jadwal acara | Sebagian | Picker tanggal ada; kontrol waktu/zona waktu dan penyimpanan timestamp harus diverifikasi untuk setiap fitur. |

## 6. Admin dan Visual Editor

| Kebutuhan | Status | Catatan |
|---|---|---|
| CRUD film, organisasi, festival/acara | Sudah ada di main | Pertahankan alur Admin yang berjalan. |
| Impor Excel dengan preview dan ekspor data | Sudah ada di main | Jangan impor arsip secara massal tanpa rekonsiliasi data dan status review. |
| Upload media ke R2 | Terblokir | Memerlukan bucket dan binding R2 yang benar. |
| Review akun/klaim, kontribusi, komentar, media, profil, membership, izin edit | Skema D1 siap; kode siap di PR #10 | Migrasi v8/v9 sudah diterapkan di D1. Panel Admin menunggu merge/deploy dan uji otorisasi end-to-end. |
| Visual Editor v5: pilih elemen, navigasi, edit teks/tautan/gambar, crop/alt, warna/ukuran/spacing, drag, hide/show/reset, undo/redo | Sudah ada di main | Scope media per entitas dijaga. |
| Menyusun ulang DOM bebas atau membuat section kompleks dari editor | Bukan bagian dari kemampuan saat ini | Jangan dipromosikan sebagai fitur yang sudah didukung. |

## 7. Penyimpanan dan pengarsipan otomatis

| Kebutuhan | Status | Catatan |
|---|---|---|
| Arsip media film setelah lima bulan | Terblokir | Logika antrean tersedia di PR #10; baru aktif setelah R2 dikonfigurasi. |
| Arsip logo Studio/instansi/komunitas setelah tiga bulan | Terblokir | Hak penggunaan harus disetujui terlebih dahulu. |
| Arsip avatar/cover profil setelah 30 hari | Terblokir | Hak penggunaan dan kepemilikan aset harus jelas. |
| Menyimpan URL sumber asli di D1 dan salinan biner di R2 | Sebagian | Logika disiapkan di PR #10, tetapi belum diuji pada bucket produksi. |
| YouTube/Vimeo tetap berupa embed; postingan sosial tidak diunduh | Sudah ditetapkan sebagai aturan | Tidak melakukan pengunduhan konten platform pihak ketiga. |

## Urutan pengerjaan berikutnya

1. Selesaikan review dan merge PR #10 setelah pemeriksaan keamanan/otorisasi final; migrasi v6–v10 sekarang sudah diterapkan di D1 produksi. Lalu deploy Worker dan website.
2. Aktifkan R2 dan siapkan bucket serta binding `MEDIA` setelah persetujuan pemilik akun/billing; lalu uji upload, delivery, dan jadwal pengarsipan.
3. Uji pengelolaan multi-video dan dokumentasi dari Admin sampai halaman detail publik setelah deploy.
4. Buat like/dislike komentar dengan satu reaksi aktif per akun per komentar.
5. Lengkapi alur snapshot rating eksternal yang diizinkan, serta verifikasi riwayat Terakhir Dilihat dan metadata media di semua slot.

## Aturan perubahan

- Jadikan dokumen ini dan `MASTER_REVISION_BASELINE.md` sebagai checklist kerja; jangan mengganti desain atau membangun ulang UI tanpa permintaan.
- Implementasi dianggap selesai hanya jika UI, API, database, otorisasi, validasi, error handling, dan pengujian saling sesuai.
- Pertahankan migrasi database yang aditif. Jangan menghapus atau menimpa data arsip lama.
- Jangan menyebut fitur sebagai aktif di produksi sebelum merge, deployment, migrasi D1, dan uji langsung berhasil.
