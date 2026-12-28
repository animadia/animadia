# Status Upload Media

## Status sekarang

Upload file lokal **belum diaktifkan** pada rilis awal ini agar website tetap bisa di-deploy tanpa menambahkan langganan/checkout Cloudflare R2.

- Search profil dan pagination Admin tidak membutuhkan R2.
- Kolom URL HTTPS tetap tersedia untuk poster, logo, banner, trailer, dokumentasi, foto profil, cover, dan media postingan.
- Tombol pilih file sudah memiliki gaya visual yang menyatu dengan website, tetapi dinonaktifkan sementara. Tombol tidak berpura-pura menyimpan file.
- API upload sudah dipersiapkan dan akan mengembalikan status layanan belum tersedia selama binding R2 belum dipasang.
- Tidak ada perubahan pada data media lama dan tidak ada migrasi D1 untuk tahap ini.

## Aktivasi upload di masa mendatang

Cloudflare R2 memiliki kuota gratis, tetapi proses onboarding-nya tetap meminta penambahan langganan R2 melalui checkout. Tidak perlu melakukan langkah berikut sekarang.

Saat siap mengaktifkan upload:
1. Buat bucket bernama **`animasipar-media`** di akun Cloudflare yang sama dengan Worker **`animasipar-api`**.
2. Tambahkan binding R2 **`MEDIA`** pada `api/wrangler.jsonc` dengan bucket tersebut.
3. Aktifkan kembali kontrol file di website dan Admin.
4. Jalankan validasi dan deployment, lalu uji unggah dan pengambilan file.

## Format dan batas yang sudah disiapkan pada API

| Jenis | Format | Batas |
|---|---|---:|
| Gambar | PNG, JPG/JPEG, WEBP, GIF | 10 MB |
| Video | MP4, WEBM, MOV | 90 MB |
| Dokumen/lainnya | PDF, TXT, CSV, DOC, DOCX, PPTX, XLSX, ZIP | 20 MB |
| Avatar dan cover | PNG, JPG/JPEG, WEBP, GIF | minimal 8 KB, maksimal 10 MB |

Video lokal yang sudah tersimpan akan dirender memakai pemutar HTML5. Video YouTube/Vimeo tetap menggunakan embed. Status hak penggunaan dan verifikasi tetap berlaku sebelum media dokumentasi/video dipublikasikan.

## Backup poster otomatis ke GitHub

API Worker memiliki jadwal Cron harian `0 3 * * *` (10.00 WIB). Backup poster GitHub terjadwal tersedia dalam mode opt-in dan **nonaktif secara default**.

Sebelum mengaktifkannya, pengelola harus memastikan bahwa poster yang akan disalin memang boleh disimpan ulang pada repositori publik. Persetujuan menampilkan poster di katalog (`approval_status=approved`) tidak otomatis berarti izin menyalin file.

Tambahkan konfigurasi berikut pada Worker `animasipar-api` setelah peninjauan hak selesai:

- `POSTER_AUTO_ARCHIVE_ENABLED=true`
- `POSTER_AUTO_ARCHIVE_RIGHTS_ACKNOWLEDGED=true`

Secret `GITHUB_TOKEN` yang sudah digunakan oleh fitur migrasi manual harus memiliki akses Contents: Read and write ke `animadia/animadia`. Jangan menaruh token di `wrangler.jsonc` atau repository.

Setiap jadwal memindai maksimal 250 kandidat, mencoba maksimal 2 poster, lalu memublikasikan file ke `main` dan memperbarui URL D1 hanya setelah commit GitHub berhasil. Kandidat harus tetap memenuhi syarat yang sama dengan migrasi manual: poster film yang published/verified, media approved, URL gambar langsung yang aman, dan PNG/JPG/WebP maksimal 1 MB. Kegagalan dicatat di log Worker dan akan dicoba kembali pada jadwal berikutnya. Poster yang tidak memenuhi syarat tidak dihapus atau diubah.

Jika masih ada poster tertinggal di branch `animasipar-poster-staging` (publikasi atau pembaruan D1 gagal), jadwal berikutnya menerbitkannya dulu sebelum mengambil poster baru. Ini termasuk poster yang disiapkan manual lewat Admin tetapi belum dipublikasikan.

Token sebaiknya berupa fine-grained token yang hanya mencakup repositori `animadia/animadia` dengan izin Contents: Read and write, tanpa izin lain.

Fitur ini tidak mengunduh ulang media yang sudah memakai path arsip GitHub. Nonaktifkan dengan mengubah kedua flag menjadi `false`. Perubahan konfigurasi Worker memerlukan deployment API agar berlaku.
