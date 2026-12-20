# Fitur Baru AnimaSipar: Implementasi dan Prasyarat Produksi

Dokumen ini mencatat status nyata untuk kelompok revisi yang diminta. Status tidak dianggap selesai hanya karena rancangan UI atau tabel sudah ada.

## Sudah diterapkan pada paket revisi ini

1. **Editor visual per film.** Kunci elemen sekarang memasukkan identitas entitas stabil (`film:<id>`), bukan hanya jalur DOM. Perubahan pada elemen detail sebuah judul tidak lagi menimpa jalur elemen yang sama pada judul lain.
2. **Satu sumber media poster.** Poster kartu katalog dan poster pada detail film berbagi `data-ani-media-key` yang sama untuk film bersangkutan. Mengganti gambarnya dari editor menyinkronkan kedua tempat. Banner detail mendapat kunci media `banner` terpisah. Kunci ini juga dapat dipakai untuk still, thumbnail, backdrop, dan varian gambar lainnya.
3. **Kalender tanggal.** Website dan Admin memakai kalender kustom berbahasa Indonesia dengan navigasi bulan, pilihan hari, tombol hari ini, dan hapus tanggal. Nilai yang dikirim tetap ISO `YYYY-MM-DD`, sehingga aman dibaca form dan API.

## Belum aktif, sengaja tidak dipalsukan

### Akun, autentikasi, dan profil publik

Tampilan akun lama masih merupakan profil lokal browser. Login server, verifikasi identitas, pengelolaan sesi HttpOnly, halaman profil `@username`, editor profil, dan postingan belum terhubung ke API produksi. Database saat ini memiliki tabel identitas/akun dari generasi sebelumnya, tetapi struktur kolomnya belum dapat diverifikasi secara read-only melalui sesi dashboard yang tersedia. Fondasi skema v6 juga masih parsial: 6 dari 23 tabel yang disyaratkan tersedia.

Sebelum alur akun diaktifkan, perlu audit DDL tabel `app_users`, `public_profiles`, `account_sessions`, `device_account_links`, `user_roles`, `organization_profiles`, `organization_members`, dan `account_verification_requests`, lalu migrasi tambahan yang cocok dengan struktur aktual. Password harus diproses dengan Argon2id, disimpan sebagai hash saja, tidak pernah dikembalikan oleh endpoint admin, dan sesi harus memakai cookie HttpOnly/Secure/SameSite serta proteksi CSRF. Placeholder profil arsip harus tetap terpisah dari akun yang benar-benar berhasil diverifikasi.

### Pengarsipan media otomatis

Worker saat ini belum memiliki binding R2 `MEDIA` dan belum memiliki Cron Trigger aktif. Karena itu file belum dapat disalin otomatis ke penyimpanan objek. Aturan target yang harus dipertahankan:
- Poster/banner/backdrop/still/gallery/thumbnail film: setelah 5 bulan.
- Logo studio, sekolah/kampus, instansi, dan komunitas: setelah 3 bulan.
- Avatar/cover profil: setelah 30 hari.
- Media postingan: tetap mengikuti postingannya, bukan dihapus oleh kebijakan umur media profil.

Salinan hanya boleh dibuat untuk berkas langsung yang jenis dan izinnya jelas. Tautan YouTube/Vimeo tetap menjadi embed/tautan sumber; Worker tidak boleh mengunduh MP4 dari halaman video pihak ketiga. Thumbnail boleh disimpan jika tersedia melalui sumber resmi/diizinkan. File MP4 milik pengguna atau pemegang hak dapat diunggah langsung setelah R2 aktif.

### Kontribusi tamu dan halaman festival

Rating dan diskusi yang sekarang terlihat pada website masih memiliki bagian yang tersimpan di browser; formulir koreksi/usulan juga belum menjadi antrean moderasi server penuh. Kontribusi tamu perlu masuk ke tabel inbox dengan status `needs_review`, sumber, waktu, dan riwayat moderasi. Tidak boleh langsung mengubah data terverifikasi. Editor festival kaya konten perlu memetakan blok, media, jadwal, sumber, dan status publikasi ke D1 sebelum diaktifkan.

## Prasyarat produksi yang teridentifikasi

- API Worker saat ini sehat dan D1 tersambung.
- D1 memiliki 47 tabel, tetapi status migrasi v6 masih 6/23.
- R2 binding `MEDIA` belum tersedia.
- Cron Trigger belum dikonfigurasi.
- Tidak ada migrasi atau perubahan data produksi yang dijalankan oleh paket ini.
