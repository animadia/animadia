# Panduan Mengaktifkan Upload Media

Fitur upload menyimpan berkas di Cloudflare R2. D1 hanya menyimpan metadata dan URL sehingga gambar, video, dan dokumen tidak dimasukkan sebagai teks/base64 ke database.

## 1. Buat bucket R2

1. Masuk ke [Cloudflare Dashboard](https://dash.cloudflare.com/).
2. Pilih **R2 Object Storage**.
3. Pilih **Create bucket**.
4. Beri nama persis **`animasipar-media`**.
5. Selesaikan pembuatan bucket. Biarkan akses publik bucket tetap nonaktif; file dibaca melalui route Worker yang sudah memeriksa prefix objek.

Bucket harus dibuat pada akun Cloudflare yang sama dengan Worker **`animasipar-api`**.

## 2. Hubungkan binding

File `api/wrangler.jsonc` sudah mendeklarasikan binding berikut:

- Binding: **`MEDIA`**
- Bucket: **`animasipar-media`**

Setelah bucket selesai dibuat, perubahan konfigurasi dapat di-deploy. Wrangler akan memasangkan binding tersebut ke Worker API. Jangan mengubah nama binding atau nama bucket.

## 3. Batas dan format upload

| Jenis | Format yang diterima | Batas |
|---|---|---:|
| Gambar | PNG, JPG/JPEG, WEBP, GIF | 10 MB |
| Video | MP4, WEBM, MOV | 90 MB |
| Dokumen/lainnya | PDF, TXT, CSV, DOC, DOCX, PPTX, XLSX, ZIP | 20 MB |
| Foto profil dan cover | PNG, JPG/JPEG, WEBP, GIF | 8 KB minimum, 10 MB maksimum |

Batas video dibuat di bawah batas request Cloudflare Worker. Pilih ukuran yang sesuai kebutuhan arsip dan koneksi pengunggah.

## 4. Alur penyimpanan

- Poster, logo, dan foto profil tetap mempunyai metadata media di D1.
- Banner, video, lampiran dokumentasi, dan file postingan disimpan di R2; URL serta metadata yang diperlukan disimpan melalui API yang sudah ada.
- File lokal tidak menghapus dukungan URL HTTPS. Keduanya tetap dapat digunakan.
- Video YouTube/Vimeo tetap menggunakan embed. Video lokal MP4/WEBM/MOV ditampilkan dengan pemutar HTML5.
- Upload tidak otomatis membuat konten resmi. Status verifikasi dan izin penggunaan tetap berlaku sebelum dokumentasi/video dipublikasikan.

## 5. Biaya dan pemantauan

R2 mempunyai kuota gratis bulanan untuk penyimpanan dan operasi tertentu, tetapi pemakaian di atas kuota dapat menimbulkan biaya. Periksa halaman penggunaan R2 di Cloudflare secara berkala. Fitur ini tidak membuat bucket kedua atau mengubah D1 produksi.
