# Panduan Impor Arsip Animasi Indonesia v5

## Sumber yang dicocokkan

Workbook: `Arsip-Animasi-Indonesia-FINAL-20Des2026-V5.xlsx`  
CSV pendamping: `Arsip-Animasi-Indonesia-FINAL-20Des2026-V5.csv`

Keduanya berisi tabel utama yang sama: **602 judul film**, dengan urutan judul yang cocok antara CSV dan sheet `Tabel Final`. Workbook juga memuat rekap 30 studio, 20 kampus/SMK, 10 asosiasi/komunitas, dan 27 festival/platform.

Catatan rekonsiliasi: sel `RECAP FINAL` menyebut 603 judul pada satu ringkasan, tetapi baris data aktual `Tabel Final` berjumlah 602 dan judul tabelnya juga menyatakan 602. Untuk impor, jumlah baris data pada `Tabel Final` dipakai sebagai acuan. Angka rekap tidak dipakai untuk membuat baris tambahan.

Dalam tabel film, 60 baris memiliki isi pada kolom poster (63 URL bila seluruh alternatif dalam sel dihitung); 54 baris memiliki teks pada kolom trailer/tautan, tetapi tidak semuanya memuat URL langsung. Karena itu teks referensi dipertahankan walaupun tidak dapat dijadikan tautan aktif.

## Cara menggunakan di Admin

1. Buka tab **Film**, pilih **Impor Excel**, lalu unggah workbook v5 atau CSV v5.
2. Klik **Periksa & tampilkan pratinjau**. Pastikan jumlah pembaruan/data baru dan baris yang perlu diperiksa masuk akal.
3. Baris yang cocok memakai ID yang tersedia; pada workbook v5 yang tidak punya ID D1, sistem mencocokkan judul yang dinormalisasi. Bila satu judul cocok dengan lebih dari satu entri, baris ditandai untuk pemeriksaan dan tidak diimpor otomatis.
4. Buka tab **Organisasi** dan unggah workbook yang sama untuk membaca rekap studio, kampus/SMK, serta asosiasi/komunitas. Nama yang muncul berulang, terutama pada kelompok yang berbeda, ditandai agar tidak membuat profil ganda.
5. Buka tab **Festival & acara** dan unggah workbook yang sama untuk membaca `Recap Festival`. Karena rekap ini tidak memberikan tanggal mulai/selesai setiap edisi, entri dibuat sebagai `needs_review`, bukan acara mendatang atau selesai.

CSV v5 hanya memuat tabel film. Untuk rekap studio, sekolah/kampus, komunitas, dan festival gunakan workbook XLSX.

## Pemetaan kolom film

| Kolom sumber | Field AnimaSipar |
|---|---|
| No | `legacy_no` |
| Judul | `title` |
| Sutradara / Kreator | `legacy_creator_text` |
| Studio / Sekolah / Kampus (detail) | `legacy_studio_text` |
| Kategori | `production_category` |
| Festival / Jalur | `festival_or_path` |
| Tahun / Catatan | `year_or_period_note` |
| Tahun | `release_year` |
| Akun Studio / Tim | `studio_social_handle` |
| Akun Sutradara | `creator_social_handle` |
| Trailer / Link | URL trailer YouTube atau URL tonton resmi yang labelnya jelas; teks sumber lengkap disimpan sebagai catatan referensi |
| Sumber | `source_label` |
| Poster (link) | Kandidat URL HTTPS poster; deskripsi sumber disimpan sebagai catatan referensi |

Untuk poster dengan beberapa alternatif pada satu sel, sistem hanya mengisi `poster_url` otomatis ketika URL HTTPS tampak seperti file gambar langsung (akhiran .jpg/.jpeg/.png/.webp/.gif/.avif/.bmp) dan labelnya cukup jelas menyebut poster. Label title screen, title card, thumbnail, materi promosi, carousel, atau visual yang dinyatakan bukan poster membuat kandidat dilewati. Pemilihan otomatis sengaja konservatif.

URL Instagram/Facebook/Threads/TikTok, YouTube/Vimeo, dan halaman website tidak digunakan sebagai `src` gambar. Tautan sosial/halaman yang sesuai disimpan di `source_url` dan seluruh teks mentah tetap ada di `poster_reference_notes`. Dengan begitu sumber masih dapat dibuka tanpa membuat kartu film mencoba memuat halaman HTML sebagai gambar.

Di form Edit film, bagian **Catatan referensi poster** menampilkan URL yang ditemukan. Gunakan **Buka** untuk memeriksa halaman sumber atau **Uji sebagai poster** untuk mencoba kandidat lain. Pratinjau akan menguji apakah browser benar-benar menerima gambar dan menampilkan dimensinya; URL yang tidak berhasil dimuat tidak dapat disimpan sebagai poster lewat form Admin. Periksa juga label/konteks gambar, karena gambar yang termuat belum tentu poster resmi atau memiliki izin publikasi.

Setelah URL gambar tersimpan, aset eksternal masuk antrean **Review → Media Film / Logo**. Pilih **Tampilkan di arsip** setelah memastikan gambar termuat, cocok dengan entri, dan sumbernya dapat ditelusuri. Pilih **Sembunyikan** untuk tidak menayangkannya. Daftar memiliki filter **Menunggu review**, **Ditampilkan di arsip**, **Disembunyikan**, dan **Semua media**; setelah suatu tindakan, item berpindah ke status yang sesuai.

Tindakan tersebut hanya mengatur penayangan di katalog AnimaSipar. Sistem tidak meminta Admin menyatakan bahwa AnimaSipar memiliki izin, lisensi, atau hak atas gambar; nilai hak yang belum diketahui tetap unknown. Hak cipta/kepemilikan tetap pada kreator atau pemegang hak masing-masing, dan AnimaSipar tidak mengklaim kepemilikannya. Tautan sumber asli ditampilkan pada detail film bila tersedia. Akses publik ke suatu gambar tidak otomatis berarti gambar itu domain publik atau bebas digunakan ulang; catat sumber/kredit, dan sembunyikan media bila ada keberatan dari pemegang hak.

Tautan trailer otomatis hanya diisi untuk URL YouTube yang secara jelas diberi label trailer/teaser. URL bertanda full film/film/tonton/watch dapat masuk ke tautan tonton resmi. Tautan Vimeo atau rujukan lain tidak dipaksakan menjadi trailer YouTube; teks mentahnya tetap disimpan untuk pemeriksaan manual.

## Pemetaan rekap organisasi dan festival

- `Recap Studio` → organisasi kelompok `studio`.
- `Recap Kampus & SMK` → organisasi kelompok `education`.
- `Recap Asosiasi & Komunitas` → organisasi kelompok `community`; kolom `Akun / Basis` disimpan terpisah sebagai teks akun sosial.
- `Recap Festival` → entri festival/acara dengan status `needs_review`; tanggal yang tidak tersedia tidak dibuat-buat.

Akun sosial film dan organisasi disimpan pada metadata arsip tambahan, sehingga tidak perlu menjejalkan handle ke kolom nama atau catatan umum.

Rekap studio/organisasi dan festival v5 tidak menyediakan kolom URL logo atau poster. Gambar untuk kartu Studio, Komunitas, Kampus, dan Festival harus ditambahkan kemudian dari field **Link logo** atau **Link poster acara** di Admin. Masukkan URL gambar langsung HTTPS, tunggu pratinjau berhasil dimuat, lalu simpan. Di antrean media, Admin dapat memilih apakah logo/poster ditampilkan atau disembunyikan. Tautan sumber dicatat bila tersedia. Persetujuan tayang bukan klaim kepemilikan atau lisensi dari AnimaSipar. Website tidak membuat atau mengambil gambar berdasarkan nama organisasi/festival.

## Aturan keselamatan data

- Sel kosong dan tanda `—` dianggap tidak ada pembaruan, sehingga tidak menghapus isi database.
- `__CLEAR__` hanya digunakan ketika memang sengaja ingin mengosongkan sebuah field.
- Data yang cocok nama/ID diperbarui; data yang belum ada dibuat sebagai entri baru.
- Entri film baru otomatis `needs_review` dan `draft`. Entri organisasi dan festival juga menunggu verifikasi.
- Film baru hanya dapat diterbitkan dengan publication_status=published setelah data berstatus verification_status=verified. Film lama yang sudah published tetap tampil dan tetap bisa diperbarui lewat impor meskipun penanda verifikasi lamanya belum verified; impor metadata tidak mengubah status publikasi/verifikasi.
- Poster/logo publik hanya ditampilkan setelah approval_status=approved, yang berarti Admin memilih menayangkan gambar itu di arsip. Status ini tidak mengubah license_status, tidak mengisi izin/lisensi, dan tidak menyatakan AnimaSipar memiliki hak.
- URL sosial/video/halaman website ditolak sebagai URL gambar. URL gambar langsung tetap memerlukan pratinjau browser dan pemeriksaan kecocokan.
- Entri baru hasil impor tetap draft / needs_review, sehingga tidak tampil di katalog publik sebelum dipublikasikan.
- Tidak ada arsip lama yang dihapus, tidak ada upload berkas lokal, dan tidak ada kebutuhan R2/langganan untuk proses ini.
- Metadata akun sosial dan catatan referensi disimpan dalam tabel tambahan yang dibuat oleh API saat dibutuhkan; tidak memerlukan migrasi D1 manual.

## Apa yang belum disediakan oleh workbook

File ini belum berisi ID D1 untuk setiap film, logo tiap organisasi, tanggal/edisi untuk semua festival, maupun izin publikasi/hak penggunaan setiap poster dan video. Sistem tidak mengarang nilai tersebut. Baris yang belum terverifikasi tetap menjadi draf sampai Admin melengkapi dan meninjau sumbernya.
