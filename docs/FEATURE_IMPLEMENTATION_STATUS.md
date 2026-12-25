# AnimaSipar - Status Implementasi Fitur

**Pembaruan:** 21 Desember 2026  
**Tujuan:** daftar kontrol implementasi agar kebutuhan proyek tidak hilang saat revisi. Tabel D1 v6 (23/23), runtime v7 (6/6), tabel akun v8 (19/19), dan metadata v10 (16/16) terdeteksi di produksi pada 21 Desember 2026. Dua kolom `search_query_events.result_count` dan `search_query_events.is_suggestion_click` sudah ditambahkan dan terverifikasi di D1. PR #10 sampai #17 sudah digabung ke main. Perbaikan autentikasi dan secret password terpisah telah di-deploy; pembuatan serta login akun pertama sudah dikonfirmasi berhasil oleh pengguna. Perbaikan pemetaan nama lengkap/nama tampilan/username dan refresh UI setelah edit profil pada PR #16 juga sudah di-deploy melalui GitHub Actions run #50721918523; deployment website/API dan smoke test produksi berhasil. R2 tetap nonaktif.

## Arti status

- **Sudah ada di main:** kode tersedia pada branch produksi saat ini; tetap perlu uji regresi setelah perubahan.
- **Sudah di-deploy; menunggu uji end-to-end:** kode sudah digabung dan Worker sudah ter-deploy, tetapi fitur belum dianggap aktif sebelum alur nyata diuji di produksi.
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
| Festival: Terbaru/Populer, Coming Soon, Arsip, Perlu Verifikasi | Sudah di-deploy; menunggu uji end-to-end | Form kontribusi festival sudah di-deploy; alur kontribusi masih perlu diuji. |
| Tema terang/gelap dan navigasi mobile horizontal yang tetap terlihat | Sudah ada di main | Tidak diganti menjadi hamburger atau drawer. |
| Lebar halaman, tooltip direktori, logo poster, grid terpusat, dan arah navigasi v5 | Sudah ada di main | Revisi baru tidak boleh menghapus keputusan visual yang sudah disetujui. |

## 2. Arsip film, media, video, dan dokumentasi

| Kebutuhan | Status | Catatan |
|---|---|---|
| Perubahan poster/banner hanya untuk film yang dipilih | Sudah ada di main | Perbaikan scoped media editor masuk melalui PR #8. Katalog dan detail menggunakan media key yang sama. |
| URL poster, logo, dan poster festival | Perbaikan PR #33 + PR tindak lanjut ini; menunggu merge/deploy | Impor v5 hanya memilih kandidat file gambar langsung yang eksplisit dan menyimpan tautan halaman sosial sebagai sumber. Admin dapat mempratinjau gambar serta memilih Tampilkan di arsip / Sembunyikan. Status ini hanya mengatur penayangan dan tidak mengubah license_status atau mengklaim hak AnimaSipar. Filter antrean memisahkan menunggu, ditampilkan, disembunyikan, dan semua media. API publik hanya mengirim gambar yang approval_status=approved. Sumber poster film dikirim ke detail publik sebagai tautan atribusi. Logo studio/poster festival tetap harus diisi manual karena workbook v5 tidak memiliki URL gambar. PR #34 membersihkan URL halaman lama yang berasal dari referensi workbook, tanpa menghapus poster manual yang tidak terkait. |
| Slot poster, banner, backdrop, still, gallery, thumbnail | Sebagian | Skema media assignment tersedia; alur pengelolaan seluruh slot belum terbukti lengkap dari Admin sampai tampilan publik. |
| Upload file untuk media | Source branch: UI disiapkan, upload ditunda | Pemilih file bergaya UI tampil tetapi dinonaktifkan sementara; URL HTTPS tetap aktif. Upload permanen memerlukan object storage (R2 disiapkan untuk tahap berikutnya), jadi tidak ada langganan atau bucket yang diwajibkan untuk rilis ini. API upload dan batas format sudah disiapkan. |
| Metadata media: alt, caption, kredit, pemegang hak, lisensi, sumber, status review, urutan | Sebagian | Metadata media tersedia pada skema/media Admin, tetapi perlu audit untuk memastikan konsisten di semua slot. |
| Banyak video untuk teaser, trailer, full film, clip, BTS, interview, making-of, dokumentasi | Sudah di-deploy; menunggu uji end-to-end | Tab Admin Video Film dan API multi-video sudah di-deploy; migrasi v6/v10 sudah diterapkan di D1. Masih perlu uji end-to-end. Kedua endpoint publik video kini mensyaratkan verifikasi dan hak penggunaan yang disetujui; file video tetap berada di penyedia asal, bukan diunduh. |
| Dokumentasi film berupa teks, gambar, GIF, video, PDF, dan tautan | Sebagian; sudah di-deploy, menunggu uji end-to-end | Migrasi v6/v10 sudah diterapkan di D1 dan seluruh metadata sumber/hak penggunaan tersedia. Kode Admin/API sudah di-deploy. Tamu dapat mengusulkan dokumentasi; setelah disetujui Admin, kiriman menjadi draft sampai hak penggunaan dan verifikasi lengkap. API publik tetap menerima jenis `documentation_submission`, lalu menyimpannya melalui nilai enum v8 yang tersedia dengan penanda bagian khusus; respons publik/Admin mengembalikan jenis aslinya. Tidak memerlukan perubahan atau migrasi D1. Unggah berkas lokal/galeri banyak lampiran masih menunggu R2 dan UI lanjutan. |
| Sumber, kredit, izin, dan status publikasi dokumentasi | Sudah di-deploy; menunggu uji end-to-end | Metadata migrasi 0010 sudah diterapkan di D1. API publik hanya mengirim dokumentasi berstatus verified + published dengan hak penggunaan yang disetujui. |

## 3. Akun, profil, otorisasi, dan komunitas

| Kebutuhan | Status | Catatan |
|---|---|---|
| Empat tipe akun: Penonton, Kreator, Studio, Komunitas | Sudah di-deploy; menunggu uji end-to-end | Tabel v8 sudah diterapkan di D1 produksi. Alur belum dinyatakan aktif sampai uji login selesai. Tidak boleh mengembalikan Animator sebagai jenis terpisah. |
| Autentikasi Argon2id, cookie aman, CSRF, sesi server | Pembuatan dan login akun berhasil; uji tipe akun lain masih diperlukan | PR #12 dan #15 memindahkan derivasi Argon2id ke browser, memakai `ACCOUNT_PASSWORD_PEPPER` khusus untuk hash baru, dan mempertahankan verifikasi kredensial lama. Pengguna telah mengonfirmasi akun pertama berhasil dibuat dan login di produksi. Token CSRF kini terikat secara stabil pada rahasia sesi HttpOnly sehingga pembukaan ulang halaman atau beberapa tab tidak saling membatalkan token. Sesi lama tetap menerima token acak yang sudah telanjur diterbitkan selama masa transisinya. Formulir login dan pendaftaran juga menyediakan tombol mata: password selalu tersamarkan secara default dan kembali tersamarkan setelah formulir dikirim atau ditutup. Login ditahan selama 15 menit setelah lima percobaan gagal tanpa login berhasil; API mengirim sisa waktu sebenarnya dan formulir menampilkan hitung mundur setiap detik serta menonaktifkan tombol Login hanya untuk identitas yang sedang dikunci. Saat masa kunci berakhir, penghitung kegagalan lama direset oleh D1 menggunakan waktu UTC database agar percobaan baru tidak langsung terkunci kembali. Kegagalan konfigurasi/operasi verifier password kini dikembalikan sebagai HTTP 503 dan tidak menambah penghitung password salah; hanya ketidakcocokan kredensial yang dihitung sebagai percobaan gagal. Panel Admin kini memiliki aksi reset password per akun: browser menghitung bukti Argon2id, API membuat hash v2 dengan ACCOUNT_PASSWORD_PEPPER Production, lalu mencabut semua sesi dan perangkat tepercaya akun tersebut. Fitur reset tidak mengirim password mentah dan tidak mengubah profil atau data arsip. Jika pepper lama hilang, Admin harus menetapkan pepper baru Production sebelum menjalankan reset akun. `ADMIN_API_KEY` tetap khusus untuk akses Admin. Uji empat tipe akun, cookie/sesi, pergantian akun, dan otorisasi masih perlu dilanjutkan. |
| Maksimal lima akun tersimpan per perangkat tepercaya dan account switcher dengan avatar | Sudah di-deploy; menunggu uji end-to-end | Tabel perangkat tepercaya tersedia di D1; account switcher sudah di-deploy dan perlu diuji. Password tidak ditampilkan ke Admin. |
| Klaim identitas arsip dan badge verifikasi | Sudah di-deploy; menunggu uji end-to-end | Fitur klaim sudah di main; persetujuan Admin diperlukan sebelum klaim dianggap resmi. |
| Pencarian profil `@username` dari search utama | Sudah di-merge dan di-deploy 21 Desember 2026 | Kolom search utama mencari username, nama tampilan, dan nama lengkap akun aktif; hasil profil tampil di bawah pencarian. |
| Profil publik `@username`, bio, avatar, cover, tautan sosial, postingan | Perbaikan konsistensi nama sudah di-deploy; login menerima nama tampilan unik; unggah avatar/cover menunggu R2 | Nama lengkap menjadi nama tampilan awal; username opsional hanya menjadi handle `@username`. Setelah nama tampilan diedit, state akun aktif dan daftar akun perangkat langsung diperbarui dari respons API. Login menerima username, nama lengkap, atau nama tampilan bila nama tampilan itu unik, untuk menghindari pemilihan akun yang ambigu. Perbaikan PR #16 sudah di-deploy melalui run #50721918523 dan smoke test produksi lulus. Unggah avatar/cover tetap menunggu R2. |
| Profil organisasi, tautan sosial, postingan organisasi, dan keanggotaan | Sebagian | Permintaan anggota/izin edit dan tabel profil organisasi tersedia di D1; kode sudah di main, integrasi seluruh aksi/publikasi masih perlu diuji. |
| Peran anggota dan izin edit per film/arsip | Sebagian | Jalur permintaan izin dan review Admin sudah di-deploy; perlu pengujian otorisasi dengan akun nyata. |
| Komentar pengunjung dan balasan | Sudah di-deploy; menunggu uji end-to-end | Komentar yang belum berstatus verifikasi masuk antrean moderasi. Like/dislike tersimpan di D1 dengan satu reaksi aktif per akun atau pengunjung pada tiap komentar. |
| Like/dislike komentar, satu reaksi aktif per akun/pengunjung per komentar | Sudah di-deploy; menunggu uji end-to-end | Satu reaksi aktif per aktor/komentar, tersimpan di D1; menekan reaksi yang sama membatalkannya. |
| Kontribusi/koreksi data, profil, dan informasi/jadwal festival dengan antrean review | Sudah di-deploy; menunggu uji end-to-end | Hasil yang belum disetujui tidak boleh ditampilkan sebagai data resmi. |

## 4. Rating, popularitas, dan pencarian

| Kebutuhan | Status | Catatan |
|---|---|---|
| Rating asli AnimaSipar disimpan di server | Sudah ada di main | Runtime v7 menyimpan satu rating aktif per pengunjung dan menghitung ringkasan. |
| Populer berdasarkan jendela berjalan dua jam | Sudah ada di main | Endpoint runtime v7 menghitung pengunjung unik dalam dua jam terakhir. |
| Saran pencarian dari kueri agregat | Sudah ada di main | Kueri pendek dan berulang dipakai sebagai saran; data sensitif/URL tidak dicatat sebagai saran. |
| Terakhir Dilihat terpisah dari Populer | Sebagian | Pastikan riwayat perangkat/pengguna tidak disamakan dengan statistik populer. |
| Snapshot rating IMDb dan Letterboxd beserta riwayat | Sudah di main; input rating eksternal masih manual | Admin dapat menyimpan snapshot manual, URL sumber, jumlah suara, skala asli, nilai normalisasi /5, dan riwayat; halaman detail menampilkan snapshot eksternal terpisah dari rating AnimaSipar. |
| Refresh eksternal sekitar lima jam | Terblokir / belum dikerjakan | Kolom interval disiapkan (5 jam), tetapi status tetap `not_configured`. Otomatisasi baru boleh diaktifkan setelah tersedia API/feed/mitra yang mengizinkan akses, kredensial, scheduler, dan pengujian. |

## 5. Kalender dan tanggal

| Kebutuhan | Status | Catatan |
|---|---|---|
| Date-picker untuk semua input tanggal yang relevan | Sebagian | Kalender sudah digunakan pada formulir publik dan Admin; audit semua field tanggal tetap diperlukan. |
| Overlay kalender tidak menambah tinggi halaman | Sudah di-deploy; menunggu uji end-to-end | Perbaikan memakai portal/fixed overlay, mengukur visual viewport, membatasi tinggi, dan membuka ke atas/bawah sesuai ruang. Sudah ter-deploy dan mencakup kalender umum, formulir publik, dan Admin. |
| Tanggal/jam, zona waktu, periode publikasi, dan jadwal acara | Sebagian | Picker tanggal ada; kontrol waktu/zona waktu dan penyimpanan timestamp harus diverifikasi untuk setiap fitur. |

## 6. Admin dan Visual Editor

| Kebutuhan | Status | Catatan |
|---|---|---|
| CRUD film, organisasi, festival/acara | Sudah ada di main |
| Pencarian Admin dan pagination daftar | Sudah di-merge dan di-deploy 21 Desember 2026 | Tab daftar Admin menyediakan pencarian lokal dan navigasi ‹ 1 2 … N › di bagian atas/bawah, dengan 20 data per halaman. Endpoint dokumentasi/video/rating menyediakan hingga 3.000 baris untuk daftar. | Pertahankan alur Admin yang berjalan. |
| Impor Excel/CSV arsip v5 dengan pencocokan nama dan rekap organisasi | Sudah di main pada PR #29; penyaringan media ditingkatkan pada PR fitur berikutnya | Mendukung sheet `Tabel Final`, `Recap Studio`, `Recap Kampus & SMK`, `Recap Asosiasi & Komunitas`, `Recap Festival`, dan CSV film. ID/nama dicocokkan; duplikat ambigu ditandai; sel kosong/— tidak menghapus data. Entri baru tetap draft/perlu verifikasi. Peningkatan poster: kandidat otomatis dibatasi ke URL gambar langsung berlabel poster; tautan halaman disimpan sebagai sumber, dan Admin dapat menguji alternatif dari form Edit. Panduan: `docs/ARCHIVE_V5_IMPORT_GUIDE.md`. |
| Upload media ke R2 | Terblokir | Memerlukan bucket dan binding R2 yang benar. |
| Review akun/klaim, kontribusi, komentar, media, profil, membership, izin edit | Sudah di-deploy; menunggu uji otorisasi end-to-end | Migrasi v8/v9 sudah diterapkan di D1. Panel Admin sudah di-deploy dan perlu diuji dengan akun dan peran nyata. |
| Visual Editor v5: pilih elemen, navigasi, edit teks/tautan/gambar, crop/alt, warna/ukuran/spacing, drag, hide/show/reset, undo/redo | Sudah ada di main | Scope media per entitas dijaga. |
| Menyusun ulang DOM bebas atau membuat section kompleks dari editor | Bukan bagian dari kemampuan saat ini | Jangan dipromosikan sebagai fitur yang sudah didukung. |

## 7. Penyimpanan dan pengarsipan otomatis

| Kebutuhan | Status | Catatan |
|---|---|---|
| Arsip media film setelah lima bulan | Terblokir | Logika antrean sudah di main; baru aktif setelah R2 dikonfigurasi dan diuji. |
| Arsip logo Studio/instansi/komunitas setelah tiga bulan | Terblokir | Hak penggunaan harus disetujui terlebih dahulu. |
| Arsip avatar/cover profil setelah 30 hari | Terblokir | Hak penggunaan dan kepemilikan aset harus jelas. |
| Menyimpan URL sumber asli di D1 dan salinan biner di R2 | Sebagian | Logika sudah di main, tetapi belum diuji pada bucket produksi. |
| YouTube/Vimeo tetap berupa embed; postingan sosial tidak diunduh | Sudah ditetapkan sebagai aturan | Tidak melakukan pengunduhan konten platform pihak ketiga. |

## Urutan pengerjaan berikutnya

1. Selesaikan perbaikan skema v6: buat bookmark Time Travel baru, jalankan preflight `database/checks/04_CHECK_SEARCH_QUERY_EVENT_COLUMNS.sql`, terapkan migrasi `database/migrations/0011_repair_search_query_event_columns.sql` dari main hanya bila kedua kolom memang belum ada, lalu jalankan `database/checks/05_VERIFY_SEARCH_QUERY_EVENT_COLUMNS.sql` dan periksa kembali `/api/v1/system/status`. Setelah v6 ready, uji login empat tipe akun, sesi/cookie, pergantian akun, dan kontrol akses. Deployment Website Worker dan API Worker sudah berhasil pada run #50705114718.
2. Audit alur Admin/API multi-video dan dokumentasi sampai tampil di halaman detail publik. Jangan mengaktifkan R2 atau layanan yang berpotensi menimbulkan biaya; upload lokal dan arsip biner tetap ditahan.
3. Uji komentar, balasan, like/dislike, antrean moderasi, serta kontribusi dan koreksi data.
4. Periksa konsistensi metadata media, lisensi, kredit, dan status publikasi pada seluruh slot.
5. Verifikasi riwayat Terakhir Dilihat dan snapshot rating eksternal manual. Otomatisasi rating tetap tidak aktif tanpa sumber resmi yang mengizinkan.

## Aturan perubahan

- Jadikan dokumen ini dan `MASTER_REVISION_BASELINE.md` sebagai checklist kerja; jangan mengganti desain atau membangun ulang UI tanpa permintaan.
- Implementasi dianggap selesai hanya jika UI, API, database, otorisasi, validasi, error handling, dan pengujian saling sesuai.
- Pertahankan migrasi database yang aditif. Jangan menghapus atau menimpa data arsip lama.
- Jangan menyebut fitur sebagai aktif di produksi sebelum uji langsung pada alur terkait berhasil.


### Sinkronisasi poster katalog publik

Website mengambil semua halaman film aktif dengan publication_status=published, bukan hanya 100 entri pertama. Film lama yang memang sudah published tetap tampil walaupun penanda verifikasi lamanya belum verified, dan metadata mereka tetap bisa diperbarui lewat impor. Film baru hasil impor tetap draft / needs_review; penerbitan baru membutuhkan verifikasi data. Poster film, logo organisasi, dan poster festival dikirim ke publik hanya jika approval_status=approved, yaitu keputusan kurasi untuk menayangkan gambar di arsip. Keputusan ini tidak mengubah license_status atau menyatakan AnimaSipar memiliki izin/hak. API menolak URL sosial/video/halaman web sebagai URL gambar.


### Alur poster, logo, dan review hak media

| Langkah | Perilaku |
|---|---|
| Impor workbook v5 | URL gambar langsung dengan label poster yang jelas dapat menjadi kandidat otomatis; Instagram/YouTube/halaman web tetap menjadi sumber, bukan gambar. |
| Pilih alternatif | Admin dapat membuka referensi atau mencoba URL lain melalui form Edit. Form menunggu pratinjau gambar berhasil dimuat sebelum menyimpan. |
| Studio dan festival | Workbook v5 tidak berisi URL logo/poster. URL gambar harus ditambahkan sendiri melalui Edit organisasi atau festival. |
| Review penayangan | Antrean Review memfilter media berdasarkan Menunggu review, Ditampilkan di arsip, Disembunyikan, atau Semua media. Tindakan Tampilkan / Sembunyikan hanya mengubah approval_status. license_status tidak diubah dan tetap unknown bila tidak diketahui. |
| Hak dan atribusi | AnimaSipar tidak mengklaim kepemilikan atau lisensi gambar. Hak tetap pada pemegang aslinya; tautan sumber dicantumkan pada detail film bila tersedia. Akses publik tidak otomatis berarti domain publik atau bebas digunakan ulang. |
| Publikasi film | Film baru memerlukan verifikasi data sebelum diterbitkan. Film lama yang sudah published tetap tampil dan tetap dapat diperbarui meskipun penanda verifikasi lamanya belum verified. |

Implementasi ini tidak mengaktifkan R2, tidak mengunggah atau mengunduh gambar pihak ketiga, dan tidak memerlukan migrasi D1. Browser Admin memeriksa apakah URL dapat ditampilkan sebagai gambar; keputusan tampil bukan verifikasi hak cipta atau kepemilikan.

### Navigasi SPA, overlay, dan performa

| Area | Status | Catatan |
|---|---|---|
| Alamat halaman utama dan refresh langsung | **Sudah deployed · 21 Desember 2026** | `/films`, `/studios`, `/festivals`, `/history`, `/about`, dan `/profile/@username` memakai satu dokumen SPA dengan browser history. URL profil lama tetap kompatibel. |
| Tombol Back/Forward browser | **Sudah deployed** | Sinkron dengan route React dan query pencarian film. |
| Overlay hanya ditutup dengan tombol X | **Sudah deployed** | Handler penutup pada backdrop dihapus; handler X tetap aktif. |
| Pencarian katalog | **Sudah deployed** | Indeks teks dihitung sekali, saran di-debounce dan request lama dibatalkan. |
| Render kartu film | **Sudah deployed** | 48 kartu awal, berikutnya dimuat bertahap saat scroll. Tampilan kartu tetap. |
| Editor visual | **Sudah deployed** | Preview melewati request/polling nonvisual; observer menerapkan patch secara incremental. Preview memakai katalog statis, bukan sinkronisasi D1 langsung. |
| Deep-link fallback Cloudflare | **Sudah deployed dan smoke test lulus** | Wrangler menggunakan `not_found_handling: single-page-application`. Smoke test menguji navigasi browser ke seluruh path termasuk profil. |

Rincian: `docs/SPA_ROUTING_AND_PERFORMANCE.md`. Parse JavaScript, konfigurasi Wrangler, simulasi route, dan smoke test deep-link produksi lulus. Pengukuran RAM/CPU fisik belum dilakukan; jangan menyatakan temperatur atau konsumsi memori sudah terukur.

Rincian: `docs/SPA_ROUTING_AND_PERFORMANCE.md`. Syntax dan simulasi route lokal lulus. Pengukuran RAM/CPU fisik dan uji browser nyata belum dilakukan; jangan menyatakan temperatur atau konsumsi memori sudah terukur.
