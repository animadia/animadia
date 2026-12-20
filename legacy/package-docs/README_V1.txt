ANIMASIA - SISTEM v1 (tambalan di atas v0)

PASANG
1. Worker animasia-api > Edit code > ganti dengan api/animasia-api-worker-system-v1.js (binding DB, ADMIN_API_KEY, MEDIA tetap). Deploy.
   Tabel baru v7_* dibuat otomatis saat API dipakai; tidak perlu SQL tambahan.
2. Worker animasia-api > Settings > Triggers > Cron: 0 */5 * * *  (hitung ulang rating gabungan tiap 5 jam + hapus log >3 hari).
3. Worker website animasia > unggah ulang index.html dan admin.html (editor.html tidak berubah). Hard refresh.
4. Cek https://animasia-api.augies270.workers.dev/health -> versi system-v1.0.0.

ISI
- Mode gelap/terang ikut sistem; pilihan manual disimpan di cookie.
- Populer = jumlah pengunjung unik per judul dalam 2 jam terakhir (server), bukan riwayat perangkat.
- Rating bintang masuk server (1 suara/pengunjung/judul, bisa diubah) + rating gabungan situs + IMDb + Letterboxd.
- Saran pencarian ala YouTube/X (query dicari >=2 pengunjung dalam 24 jam, ditambah judul lokal).
- Admin > Film: kolom baru banner, embed YouTube/Vimeo, rating IMDb/Letterboxd (isi manual).
- Detail film memutar embed dari database bila trailer di sheet bukan YouTube.
- Grid direktori studio rata tengah.

CATATAN
- Rating IMDb/Letterboxd diisi manual lewat Admin; tidak ada scraping (melanggar ketentuan kedua situs).
- Jumlah "entri" lintas platform bukan pengguna unik.
- Banner tersimpan dan tersedia di /api/v1/media-map, tetapi slide beranda belum memakainya.
- Belum ada: login server, ganti akun, verifikasi studio, klaim kontributor, like/dislike komentar, feed profil, tombol Daftarkan film.
