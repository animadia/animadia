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
