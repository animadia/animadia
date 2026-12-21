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

| Kolom sumber | Field Animadia |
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

Untuk poster dengan beberapa alternatif pada satu sel, pemilih memberi prioritas pada label poster dan rasio 2:3. Judul layar, title card, thumbnail, atau visual resmi yang tidak dinyatakan sebagai poster tidak dipilih sebagai poster utama. Semua teks sumber tetap disimpan sebagai catatan supaya dapat diperiksa ulang.

Alamat Instagram, Facebook, TikTok, Pinterest, X/Twitter, Threads, YouTube, dan Vimeo dikenali sebagai halaman/postingan, bukan file gambar. Tautan tersebut tidak otomatis dijadikan poster_url; seluruh sumber aslinya tetap berada di poster_reference_notes. Pada editor film, bagian **Alternatif poster dari catatan workbook** menampilkan kandidat yang dapat dicoba sebagai poster. Admin dapat membuka tautan halaman sosial untuk memeriksa sumber, tetapi harus memasukkan URL gambar langsung secara terpisah.

URL gambar diperiksa melalui pratinjau browser sebelum penyimpanan. Tautan harus HTTPS dan pratinjaunya harus berhasil dimuat sebagai gambar. CDN yang tidak memakai ekstensi .jpg/.png tetap bisa digunakan selama pratinjau gambar berhasil.

Tautan trailer otomatis hanya diisi untuk URL YouTube yang secara jelas diberi label trailer/teaser. URL bertanda full film/film/tonton/watch dapat masuk ke tautan tonton resmi. Tautan Vimeo atau rujukan lain tidak dipaksakan menjadi trailer YouTube; teks mentahnya tetap disimpan untuk pemeriksaan manual.

## Pemetaan rekap organisasi dan festival

- `Recap Studio` → organisasi kelompok `studio`.
- `Recap Kampus & SMK` → organisasi kelompok `education`.
- `Recap Asosiasi & Komunitas` → organisasi kelompok `community`; kolom `Akun / Basis` disimpan terpisah sebagai teks akun sosial.
- `Recap Festival` → entri festival/acara dengan status `needs_review`; tanggal yang tidak tersedia tidak dibuat-buat.

Akun sosial film dan organisasi disimpan pada metadata arsip tambahan, sehingga tidak perlu menjejalkan handle ke kolom nama atau catatan umum.

## Aturan keselamatan data

- Sel kosong dan tanda `—` dianggap tidak ada pembaruan, sehingga tidak menghapus isi database.
- `__CLEAR__` hanya digunakan ketika memang sengaja ingin mengosongkan sebuah field.
- Data yang cocok nama/ID diperbarui; data yang belum ada dibuat sebagai entri baru.
- Entri film baru otomatis `needs_review` dan `draft`. Entri organisasi dan festival juga menunggu verifikasi.
- Status verifikasi/publikasi entri yang sudah ada tidak diubah oleh file impor. Film baru tidak tampil di katalog publik sebelum diverifikasi dan dipublikasikan.
- Penerapan URL poster/logo mencatat media sebagai pending dengan hak penggunaan unknown. Media baru tidak dikirim ke API publik sampai Admin menyetujui sumber/haknya dengan status izin, lisensi, atau domain publik.
- Verifikasi entri dan persetujuan hak gambar merupakan dua pemeriksaan terpisah. Film perlu verification_status=verified dan publication_status=published; organisasi serta festival/acara perlu verification_status=verified. Persetujuan media tidak otomatis memublikasikan entri.
- Tidak ada arsip lama yang dihapus, tidak ada upload berkas lokal, dan tidak ada kebutuhan R2/langganan untuk proses ini.
- Metadata akun sosial dan catatan referensi disimpan dalam tabel tambahan yang dibuat oleh API saat dibutuhkan; tidak memerlukan migrasi D1 manual.

## Apa yang belum disediakan oleh workbook

File ini belum berisi ID D1 untuk setiap film, logo tiap organisasi, tanggal/edisi untuk semua festival, maupun izin publikasi/hak penggunaan setiap poster dan video. Sistem tidak mengarang nilai tersebut. Baris yang belum terverifikasi tetap menjadi draf sampai Admin melengkapi dan meninjau sumbernya.
