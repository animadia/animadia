# Navigasi SPA, Overlay, dan Performa

Pembaruan: 21 Desember 2026

Dokumen ini mencatat perubahan struktur navigasi dan optimasi runtime tanpa mengubah rancangan visual website.

## Alamat halaman

Website tetap menggunakan satu dokumen HTML utama dan navigasi client-side. Menu tidak perlu memuat ulang dokumen penuh ketika berpindah halaman, tetapi setiap tampilan utama memiliki alamat yang stabil:

| Halaman | Alamat |
|---|---|
| Beranda | `/` |
| Film | `/films` |
| Studio & institusi | `/studios` |
| Festival & acara | `/festivals` |
| Riwayat | `/history` |
| Tentang | `/about` |
| Profil publik | `/profile/@username` |

Pencarian film menambahkan query pada alamat, misalnya `/films?q=di%20ujung`. Perubahan kata pencarian mengganti entri riwayat saat ini, bukan membuat satu entri browser-history untuk setiap huruf. Tombol Back/Forward menyinkronkan kembali alamat dan tampilan. Format profil lama `/?profile=%40username` tetap diterima dan diarahkan ke format profil baru.

Wrangler memakai `assets.not_found_handling: "single-page-application"`. Cloudflare menerapkan fallback untuk permintaan navigasi browser (header `Sec-Fetch-Mode: navigate`) yang tidak cocok dengan file statis, lalu mengirim dokumen SPA utama. Karena perilaku ini ditujukan untuk navigasi dokumen, smoke test produksi meniru browser dengan header navigasi dan mengikuti redirect HTML otomatis. Refresh langsung pada `/films` atau `/profile/@username` tidak bergantung pada navigasi dari beranda.

## Overlay

Klik pada area luar kartu overlay tidak lagi menutup overlay. Penutupan dilakukan melalui tombol `X` di masing-masing overlay. Handler klik pada konten overlay tetap dipertahankan untuk mencegah interaksi dalam kartu dianggap sebagai klik luar.

## Pencarian dan jumlah elemen kartu

- Teks pencarian film dinormalisasi dan diindeks sekali per perubahan data film. Ketika pengguna mengetik, filter membandingkan query dengan indeks tersebut, bukan membangun ulang gabungan teks semua field.
- Saran pencarian memakai jeda 320 ms, mulai meminta data setelah dua karakter, dan membatalkan request sebelumnya jika query berubah.
- Daftar Film memasang 48 kartu awal. Kartu berikutnya dimuat per 48 melalui IntersectionObserver ketika pengguna mendekati bagian bawah daftar. Tampilan grid dan desain kartu tidak diubah.
- Query pencarian Film disimpan pada URL, sehingga hasil dapat dibagikan atau dipulihkan dengan refresh.

## Editor visual

Editor menggunakan website dalam iframe dengan query `animasipar-editor=1`. Di mode pratinjau ini:

- Sinkronisasi katalog D1, pemeriksaan status sistem, bootstrap sesi akun, saran pencarian, polling rating/popularitas, diskusi film, dan permintaan pembaruan festival tidak dijalankan.
- Konten pratinjau memakai katalog statis yang tertanam di website. Karena sinkronisasi D1 dilewati demi mengurangi beban, pratinjau tidak dimaksudkan untuk memeriksa data dinamis terbaru.
- MutationObserver editor memproses elemen yang berubah atau baru dibuat dan hanya menerapkan patch yang terdampak, bukan mengulang semua patch untuk setiap mutasi.
- Penulisan teks, gambar, dan style yang nilainya tidak berubah dilewati untuk mengurangi mutasi DOM yang tidak perlu.

Runtime visual-edit website juga tidak memasang observer atau menandai seluruh DOM pada pengunjung normal ketika tidak ada penyesuaian visual yang diterbitkan. Jika ada penyesuaian, perubahan DOM diproses secara incremental dan dikelompokkan ke frame animasi berikutnya.

## Batas pengujian

Pemeriksaan sumber mencakup parse JavaScript inline, parse konfigurasi Wrangler, simulasi pembacaan route (termasuk URL profil lama), dan pemeriksaan handler overlay. Workflow deployment juga memeriksa bahwa path SPA mengembalikan dokumen HTML.

Pengukuran penggunaan RAM/CPU dan pengujian browser lintas perangkat belum diukur secara langsung. Optimasi ini mengurangi pekerjaan DOM, request tambahan, dan jumlah kartu yang dirender bersamaan, tetapi tidak menjamin temperatur komputer tertentu. Evaluasi fisik tetap perlu dilakukan pada browser/perangkat nyata setelah deployment.

## Jaminan ruang lingkup

- Tidak ada perubahan desain, warna, tipografi, tata letak, atau komponen visual yang diminta.
- Tidak ada migrasi D1 atau perubahan data arsip.
- Tidak ada aktivasi R2, upload media, atau layanan berbayar.
- Perubahan berfokus pada URL, browser history, perilaku overlay, pencarian, jumlah node yang dirender, dan biaya kerja editor.
