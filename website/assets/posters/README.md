# Poster assets

Folder penyimpanan poster statis AnimaSipar.

## Struktur

Simpan poster di folder tahun publikasi:

```text
website/assets/posters/{tahun}/{slug-judul}-{film-id}.{webp|jpg|png}
```

Contoh: `website/assets/posters/2025/si-kancil-film_abc123.webp`.

## Panduan

- Gunakan WEBP/JPG untuk ukuran lebih kecil; PNG bila transparansi atau kualitas sumber memang memerlukannya.
- Usahakan setiap file sekitar 1 MB atau lebih kecil agar repositori tetap ringan.
- Jangan unggah screenshot yang masih memuat tab browser, watermark tambahan, atau elemen antarmuka.
- Simpan URL sumber, atribusi, dan catatan izin pada data film di AnimaSipar.
- Pastikan nama file unik dan jangan menimpa poster lama tanpa pemeriksaan.
- Setelah file masuk ke branch `main`, GitHub Actions akan menerbitkan aset website ke Cloudflare.

Path publik setelah deploy mengikuti path file, misalnya `/assets/posters/2025/si-kancil-film_abc123.webp`.