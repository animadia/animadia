# AnimaSipar Master Improvement Plan

**Versi:** 1.0  
**Tanggal:** 26 Desember 2026  
**Status:** Dokumen induk kerja dan acceptance baseline  
**Repositori:** repositori GitHub proyek ini  
**Infrastruktur sasaran:** GitHub + Cloudflare, dengan prioritas paket gratis

Dokumen ini mengubah prinsip AnimaSipar menjadi rencana implementasi yang dapat diuji. Dokumen ini tidak menyatakan seluruh pekerjaan sudah selesai. Status fitur harus dibuktikan melalui kode, pengujian, konfigurasi, dan pemeriksaan produksi yang relevan.

## 1. Mandat dan hasil akhir

AnimaSipar adalah katalog, arsip digital, dan sarana penemuan karya animasi Indonesia beserta orang, organisasi, pendidikan, komunitas, festival, dan dokumentasi yang terkait.

Sistem harus:
- menjaga jejak asal-usul setiap informasi penting;
- membedakan fakta terverifikasi, klaim, interpretasi, dan informasi yang belum diketahui;
- menghubungkan karya dengan kredit dan hubungan produksi tanpa menyimpulkan kepemilikan hak;
- menghormati hak cipta, lisensi, atribusi, privasi, serta permintaan koreksi;
- memungkinkan kontribusi publik dengan moderasi dan riwayat keputusan;
- mempertahankan data mentah dan histori perubahan;
- mudah dipelihara, dipindahkan, dan dipulihkan;
- tetap dapat dikembangkan dengan GitHub dan Cloudflare tanpa kewajiban berlangganan.

## 2. Prinsip yang tidak boleh dilanggar

1. **Provenance per klaim:** fakta penting memiliki sumber, judul/penerbit, URL atau referensi, tanggal akses, pencatat, dan ringkasan bukti.
2. **Append-only untuk bukti dan keputusan:** koreksi menambah catatan baru dan menunjuk catatan yang dikoreksi; jangan menghapus histori.
3. **Identitas bukan hak:** akun, profil orang/organisasi, klaim identitas, kredit karya, hubungan produksi, hak cipta, lisensi, dan izin edit adalah konsep terpisah.
4. **Verifikasi bukan publikasi:** kelayakan tayang arsip dan kelayakan tayang media dinilai secara terpisah.
5. **Ketidakpastian terlihat:** gunakan status seperti unverified, needs_review, disputed, unknown; jangan mengisi data dengan tebakan.
6. **Atribusi kontekstual:** karya kolektif, tugas sekolah/kampus, komunitas, dan produksi kolaboratif tidak dipaksa menjadi satu pemilik.
7. **Minimalisasi data pribadi:** jangan meminta atau menyimpan nomor identitas, dokumen sensitif, atau data pribadi yang tidak diperlukan untuk memverifikasi klaim.
8. **Keputusan dapat diaudit:** simpan siapa melakukan apa, kapan, alasan, ruang lingkup, bukti, dan hasil pemberitahuan.
9. **Sumber tidak sama dengan izin:** URL publik tidak memberi hak untuk menyalin poster, film, musik, foto, atau dokumen.
10. **End-to-end berarti selesai:** UI, API, database, otorisasi, validasi, error handling, tes, dokumentasi, dan deploy harus sesuai.
11. **Preservasi lebih utama daripada kosmetik:** jangan mengganti desain, menghapus fitur, atau mengimpor data secara massal tanpa audit.
12. **Portable by design:** simpan skema, migrasi, ekspor, dokumentasi, dan prosedur pemulihan dalam format yang dapat dipindahkan.

## 3. Batas identitas, kredit, dan hak

Model produk harus mempertahankan empat jenis akun:
- `consumer`: Penonton.
- `creator`: Kreator, termasuk animator.
- `studio`: Studio / Rumah Produksi.
- `community`: Komunitas.

Jangan menambah jenis akun kelima untuk animator.

Lima keputusan berikut tidak boleh disatukan:
- **Identitas:** apakah akun mewakili orang/organisasi yang diklaim.
- **Kredit:** apakah orang/organisasi tercantum dalam karya dan dalam peran apa.
- **Hubungan produksi:** production, co-production, school project, commissioner, distributor, funding, support, dan peran eksplisit lainnya.
- **Hak cipta/lisensi:** siapa pemegang hak untuk bagian tertentu, berdasarkan bukti apa, dan lisensi apa yang berlaku.
- **Kewenangan platform:** siapa boleh mengedit data arsip atau mengelola profil, berdasarkan permission yang dapat dicabut.

Verifikasi identitas tidak otomatis memberi hak edit. Hak edit tidak membuktikan kepemilikan hak cipta. Kredit produksi tidak membuktikan kepemilikan tunggal.

## 4. Ruang lingkup produk

### A. Website publik
Pertahankan struktur dan interaksi yang telah disetujui: beranda, katalog film, detail film, pencarian, direktori kreator/organisasi, festival/acara, dokumentasi, tema terang/gelap, dan navigasi mobile. Perubahan harus memperbaiki fungsi tanpa menghapus bagian lama.

### B. Akun dan profil
Selesaikan autentikasi server, sesi aman, profil, klaim identitas, verifikasi organisasi, keanggotaan, izin edit per karya, pencabutan izin, serta histori. Profil lokal/browser bukan sumber identitas yang otoritatif.

### C. Arsip film dan relasi
Pertahankan judul sumber asli, alias, tahun, sinopsis, kredit mentah, relasi kanonis, status verifikasi, status publikasi, dan catatan ketidakpastian. Satu karya dapat memiliki banyak kreator dan organisasi dengan peran yang berbeda.

### D. Media dan video
Satu karya dapat mempunyai poster, banner, backdrop, still, galeri, thumbnail, teaser, trailer, film penuh, behind-the-scenes, wawancara, dan dokumentasi. Tiap item media memiliki sumber, kredit, alt text, status pemeriksaan hak/izin, dan status publikasi sendiri. Video hanya menerima penyedia yang diizinkan (awalnya YouTube/Vimeo); jangan menerima iframe atau JavaScript bebas.

### E. Kontribusi, koreksi, dan sengketa
Sediakan alur pengajuan, bukti, permintaan informasi tambahan, keputusan, alasan, pemberitahuan, keberatan/banding, pembatasan sementara, dan penutupan kasus. Simpan histori tanpa menghapus pengajuan lama.

### F. Pencarian dan penemuan
Cari lintas judul, alias, tahun, orang, organisasi, kredit, festival, kategori, dan sumber. Filter hasil berdasarkan status publik yang sah. Bedakan popularitas, rating, histori dilihat, dan saran pencarian.

### G. Admin dan Visual Editor
Admin mengelola arsip dan antrean review dengan otorisasi server. Impor spreadsheet harus memiliki preview, laporan mapping, dan konfirmasi. Visual Editor tetap mengikuti batas kemampuan yang benar-benar tersedia; jangan menyebutnya block editor penuh jika belum mendukung struktur DOM bebas.

### H. Referensi kelembagaan
Bangun katalog referensi untuk BRIN, perguruan tinggi, perpustakaan, museum, festival, lembaga kebudayaan, pemerintah, dan publikasi riset. Catat metadata sumber dan tautan resmi. Pengambilan dokumen atau data dilakukan hanya jika akses dan ketentuan penggunaannya mengizinkan.

## 5. Matriks status implementasi

Status awal berikut berasal dari dokumentasi repositori yang diperiksa pada 26 Desember 2026. Status ini merupakan baseline audit, bukan sertifikasi produksi.

| Area | Status awal | Bukti / batas yang diketahui | Kriteria selesai |
|---|---|---|---|
| Katalog dan UI publik | Partial / perlu regresi | Website statis dan katalog legacy ada; beberapa alur perlu tes end-to-end | Tes halaman, mobile, filter, detail, tautan, API dan status publik |
| Empat jenis akun | Partial | Desain dan struktur akun tersedia | UI + autentikasi server + API + tes seluruh jenis akun |
| Autentikasi aman | Blocked / belum lengkap | Implementasi Argon2id dan sesi server dinyatakan belum selesai di Implementation Status | Hash aman, sesi Secure/HttpOnly/SameSite, rotasi, expiry, logout/revoke, rate limit dan tes |
| Klaim identitas | Partial | Tabel/antrean dan konteks klaim Admin tersedia; bukti dan workflow lengkap belum terverifikasi | Multi-bukti, request info, approve/reject/dispute, histori, notifikasi, tes akses |
| Provenance ledger | Partial / schema only | Migration 0012 dan tes SQLite ada; belum diterapkan di D1 produksi dan belum ada form/API publik penuh | API dan UI terotorisasi, visibilitas terkontrol, integrasi keputusan, staging dan verifikasi |
| Hak cipta dan izin media | Partial | Kebijakan lisensi tersedia; workflow hak per media belum terverifikasi end-to-end | Metadata hak, bukti izin, status review, takedown/restriction, tes |
| D1 produksi | Not verified penuh | Readiness endpoint historis menyatakan tabel v6-v10 siap, tetapi audit DDL/index/FK dan migration history belum lengkap | Snapshot schema, perbandingan, backup restore test, migration ledger, pre/post checks |
| Rekonsiliasi workbook | Partial | 587 baris workbook, 548 katalog embedded; 40 workbook-only dan satu site-only tercatat | 587 baris memiliki disposition dan mapping atau alasan belum dipetakan |
| R2 media | Blocked / opsional | Binding R2 belum ada pada audit terakhir; upload dapat 501 | Aktif hanya bila dibutuhkan, kuota/biaya dipahami, permission dan backup diuji |
| Cron/pekerjaan terjadwal | Not verified | Cron belum dikonfigurasi pada audit terakhir | Jadwal minimal, idempotent, log, batas kuota, dan kegagalan terpantau |
| Pencarian dan metrik | Partial / perlu uji | Implementasi sumber tersedia; ingestion, privasi, retensi dan jadwal belum terverifikasi | Tes relevansi, deduplikasi, rate limit, retensi dan perhitungan |
| Admin dan Editor | Partial / perlu regresi | UI tersedia; seluruh tindakan belum diuji | Setiap tombol terhubung ke API, server authorization, error state dan audit |
| Backup dan pemulihan | Blocked / harus dipastikan | Prosedur tertulis diperlukan; restore belum dibuktikan | Ekspor terjadwal/manual, salinan terpisah, restore drill terdokumentasi |
| Integrasi sumber lembaga | Planned | Belum ada katalog sumber lintas institusi yang teruji | Registry sumber, kebijakan akses, provenance, attribution, dan review |
| Aksesibilitas dan mobile | Not verified | Harus diperiksa per halaman | Keyboard, label, kontras, responsive layout dan smoke test |

Status harus diperbarui hanya setelah bukti baru tersedia. Jangan mengubah status menjadi implemented hanya karena tabel, dokumentasi, atau tombol telah dibuat.

## 6. Prioritas pelaksanaan dan gerbang penerimaan

### P0 — Lindungi sistem dan data
1. Audit rahasia, autentikasi, sesi, Admin authorization, CORS, input validation, dan rate limiting.
2. Inventaris D1 produksi secara read-only: tabel, DDL, kolom, indeks, foreign key, jumlah baris, migration history.
3. Buat dan uji ekspor serta pemulihan database.
4. Audit seluruh endpoint publik agar draft, unverified, archived, atau media yang belum disetujui tidak bocor.
5. Tambahkan tes regresi untuk endpoint dan halaman yang telah ada.

**Gerbang P0:** tidak ada migrasi produksi sebelum backup dan restore test; tidak ada klaim akun atau perubahan Admin tanpa otorisasi server.

### P1 — Kepercayaan identitas dan bukti
1. Alur klaim kreator/studio/komunitas terhadap profil yang sudah ada.
2. Bukti berupa URL HTTPS, kredit karya, pernyataan resmi, atau referensi publik; simpan ringkasan, bukan dokumen identitas sensitif.
3. Permintaan informasi tambahan dan tanggapan pemohon.
4. Keputusan reviewer dengan alasan dan histori append-only.
5. Sengketa dan klaim ganda tanpa menghapus klaim terdahulu.
6. Hubungkan akun dengan profil yang ada; jangan membuat profil duplikat otomatis.

**Gerbang P1:** klaim yang disetujui menghubungkan identitas saja; permission edit dan hak cipta tetap proses terpisah.

### P2 — Provenance dan riwayat arsip
1. Hubungkan sumber ke entitas dan klaim spesifik.
2. Catat source type, judul, penerbit, tanggal publikasi/akses, pencatat, bukti ringkas, status verifikasi, dan visibilitas.
3. Tampilkan sumber publik hanya jika kebijakan mengizinkan.
4. Koreksi menghasilkan peristiwa baru yang menunjuk catatan sebelumnya.
5. Catat keputusan publikasi dan alasan perubahan.

**Gerbang P2:** pengguna dapat membedakan fakta bersumber, klaim, interpretasi, dan informasi yang belum terverifikasi.

### P3 — Hak cipta dan media
1. Tetapkan rights holder per media/komponen bila diketahui.
2. Pisahkan permission, license, public domain, restricted, unknown, dan takedown request.
3. Simpan atribusi dan batas penggunaan.
4. Pisahkan hak atas film dari hak atas poster, musik, trailer, foto, dan dokumentasi.
5. Sediakan proses pembatasan sementara dan review sengketa.

**Gerbang P3:** status film verified tidak otomatis meloloskan media untuk dipublikasikan.

### P4 — Rekonsiliasi dan kualitas data
1. Pertahankan workbook asli 587 baris sebagai sumber immutable.
2. Buat ledger rekonsiliasi per baris: exact match, likely match, ambiguous, no match, rejected, atau mapped.
3. Cocokkan berdasarkan judul, alias, tahun, kreator, organisasi, dan sumber.
4. Jangan mengimpor 40 judul unmatched atau mempublikasikan draft hanya untuk mengejar angka.
5. Buat laporan duplikasi, kolom kosong, variasi nama, dan konflik.

**Gerbang P4:** seluruh 587 baris memiliki disposition yang dapat dijelaskan; tidak harus semuanya menjadi rekaman publik.

### P5 — Penemuan dan pengalaman pengguna
1. Uji pencarian judul, alias, orang, studio, tahun, festival, dan jenis karya.
2. Tampilkan filter dan label status yang jelas.
3. Pastikan navigasi, detail, direktori, dan form kontribusi bekerja di desktop dan mobile.
4. Sediakan empty state, loading, error, dan stale-cache state.
5. Periksa aksesibilitas keyboard, label input, kontras, dan alt text.

### P6 — Sumber institusional dan keberlanjutan
1. Buat registry sumber lembaga dan koleksi.
2. Prioritaskan sumber primer dan repositori resmi.
3. Catat hak akses, batas penggunaan, lisensi, dan atribusi.
4. Evaluasi Cron, R2, dan layanan tambahan hanya jika ada kebutuhan terukur.
5. Lakukan uji ekspor dan pemulihan berkala.

## 7. Standar sumber dan kualitas bukti

Urutan bobot pemeriksaan (bukan aturan otomatis) adalah:
1. sumber primer dari kreator/pemegang hak/organisasi penyelenggara;
2. katalog atau arsip resmi lembaga, kampus, festival, atau pemerintah;
3. publikasi riset dan dokumentasi institusi;
4. media berita dan wawancara yang dapat dipertanggungjawabkan;
5. kanal sosial resmi yang dapat dihubungkan dengan pemilik;
6. kontribusi komunitas dengan bukti pendukung;
7. sumber sekunder lain yang perlu corroboration.

Satu sumber tidak selalu cukup. Konflik antarsumber harus dicatat, bukan disembunyikan. Simpan tanggal akses karena halaman eksternal dapat berubah atau hilang.

## 8. Arsitektur dan disiplin layanan gratis

| Komponen | Peran | Kebijakan biaya |
|---|---|---|
| GitHub repository | Kode, dokumentasi, migration, issue, review | Gunakan fitur gratis yang tersedia; pantau Actions minutes/storage |
| GitHub Actions | Syntax, SQL regression, audit, CI | Workflow ringan; jangan jalankan job mahal tanpa kebutuhan |
| Cloudflare Workers | Website/API | Tetap pada paket gratis selama kuota dan ketentuan cukup |
| Cloudflare D1 | Database katalog dan transaksi | Pantau batas rows/read/write/storage; gunakan query efisien |
| Cloudflare R2 | Media yang memang perlu disimpan | Opsional; jangan aktifkan sebelum evaluasi kebutuhan dan batas gratis |
| External media links | Rujukan media yang di-host pemilik/platform | Gunakan URL yang sah, jangan hotlink jika dilarang |
| Local scripts | Audit, export, reconciliation, test | Gunakan Python/Node open-source |

Batas gratis dapat berubah. Periksa harga dan kuota resmi sebelum mengaktifkan fitur atau meningkatkan penggunaan. Jangan menjanjikan operasi tanpa biaya untuk trafik/penyimpanan tak terbatas.

### Pengendalian biaya dan kapasitas
- Cache hanya data publik yang aman dan dapat ditoleransi jika stale.
- Jangan cache respons akun, klaim privat, atau Admin.
- Terapkan pagination, batas hasil, indeks, dan query yang terukur.
- Batasi ukuran upload dan tipe berkas jika upload diaktifkan.
- Terapkan rate limiting pada login, pencarian mahal, dan form publik.
- Hindari scraping yang melanggar ketentuan platform; gunakan API/feeds yang diizinkan atau pencatatan manual.
- Sediakan ekspor berkala dan jangan menjadikan satu penyedia sebagai satu-satunya salinan arsip.

## 9. Keamanan, privasi, dan tata kelola

- Rahasia hanya di secret store; tidak di source, HTML, issue publik, log, atau database seed.
- Semua operasi Admin diverifikasi di server, bukan hanya disembunyikan di UI.
- Gunakan prepared statements dan validasi allowlist.
- Cookie sesi: Secure, HttpOnly, SameSite yang sesuai; rotasi dan expiry.
- Password: Argon2id dengan konfigurasi yang ditinjau; jangan merancang skema pemulihan yang mengekspos password.
- Terapkan CSRF protection bila menggunakan cookie untuk operasi mutasi.
- CORS hanya mengizinkan origin yang diperlukan.
- Log tidak menyimpan token, password, dokumen sensitif, atau data pribadi berlebihan.
- Sediakan proses koreksi, penghapusan data pribadi yang sah, pembatasan, dan penanganan insiden tanpa merusak histori arsip yang memang harus dipertahankan secara sah.
- Uji authorization negatif: akun biasa tidak dapat memanggil endpoint Admin meskipun mengirim request langsung.

## 10. Peta halaman dan komponen yang wajib diaudit

| Area | Halaman/komponen | Pengujian minimum |
|---|---|---|
| Publik | Beranda, katalog, pencarian, detail film | Render, filter, sort, API, status publik, mobile |
| Direktori | Kreator, studio, komunitas, kampus/sekolah | Profil, relasi, alias, pagination, status |
| Acara | Festival, kalender, detail, arsip | Zona waktu, tanggal, status, tautan |
| Dokumentasi | Detail dokumentasi dan media | Sumber, hak, atribusi, status tayang |
| Akun | Daftar, login, logout, profil, pergantian akun | Sesi, expiry, revoke, validasi, privasi |
| Klaim | Ajukan, bukti, status, tanggapan | Kepemilikan akun, bukti, sengketa, audit |
| Kontribusi | Koreksi film, proposal, dokumentasi | Rate limit, review, alasan, histori |
| Admin | Film, organisasi, event, media, antrean review | Server authorization, preview, audit, error |
| Editor | Select, edit, preview, undo/redo, publish | Scope, persistence, rollback, akses |
| Sistem | API status, migration checks, export | Tidak membocorkan rahasia, integritas, pemulihan |

Daftar ini adalah audit coverage. Keberadaan file/halaman tidak membuktikan bahwa semua alur sudah bekerja.

## 11. Strategi pengujian dan Definition of Done

Setiap perubahan harus menyertakan:
- pemeriksaan sintaks Worker dan script browser;
- SQL regression test terhadap skema representatif;
- tes validasi input, URL, panjang teks, enum, dan foreign key;
- tes otorisasi positif dan negatif;
- tes publication/verification/media visibility gates;
- tes append-only dan koreksi;
- tes UI untuk loading, empty, success, dan error;
- tes mobile dan aksesibilitas pada area yang diubah;
- dokumentasi status dan prosedur pemulihan bila menyentuh database.

Sebuah fitur baru hanya berstatus **implemented** jika semua bagian relevan di atas lulus. Status **deployed** hanya setelah workflow deploy sukses. Status **production verified** hanya setelah smoke test terhadap URL/DB produksi berhasil dan hasilnya dicatat.

## 12. Prosedur perubahan dan rilis

1. Baca `AGENTS.md`, baseline, data model, dan audit produksi.
2. Buat branch khusus untuk satu kelompok perubahan.
3. Ambil snapshot file dan skema yang relevan.
4. Implementasikan perubahan terkecil yang koheren.
5. Jalankan tes lokal/CI dan review diff.
6. Buka Pull Request dengan ruang lingkup, bukti tes, risiko, dan status deployment.
7. Jangan gabungkan perubahan yang gagal tes atau memiliki risiko data belum dijawab.
8. Untuk perubahan D1: backup, restore test, staging migration, pre-check, apply, post-check, dan catatan recovery.
9. Deploy melalui pipeline yang sudah ada.
10. Smoke test halaman/API terkait dan catat hasil.

Perubahan dokumentasi/rencana tidak membutuhkan migrasi D1. Dokumen ini sendiri tidak memberi otorisasi untuk mengubah data produksi.

## 13. Register risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Klaim identitas salah | Nama/reputasi dan hubungan karya keliru | Bukti berlapis, reviewer, sengketa, histori |
| Hak cipta diasumsikan dari kredit | Publikasi tanpa izin | Rights per media, permission evidence, restriction |
| Import massal tanpa mapping | Duplikasi dan hilang provenance | Reconciliation ledger dan preview |
| D1 schema drift | API rusak atau data terpisah | Snapshot, migration ledger, backup, staging |
| Admin endpoint tidak aman | Pengambilalihan arsip | Server authorization dan negative tests |
| Kehilangan database | Kehilangan arsip | Backup terpisah dan restore drill |
| Ketergantungan penyedia | Sulit migrasi | Ekspor terbuka, SQL, dokumentasi, file sumber |
| Kuota gratis terlampaui | Layanan terganggu/biaya | Monitoring, cache, batas penggunaan, fallback |
| Sumber eksternal berubah/hilang | Bukti tidak dapat diakses | Metadata kutipan, tanggal akses, ringkasan bukti |
| Klaim publik berlebihan | Kepercayaan menurun | Status implementasi berbasis bukti |

## 14. Ritme pemeliharaan

- Setiap perubahan: CI, review, dan catatan rilis.
- Mingguan atau sesuai aktivitas: periksa kegagalan workflow, error API, dan antrean review.
- Bulanan: ekspor database, verifikasi hasil backup, cek kuota dan konfigurasi.
- Berkala: uji pemulihan dari backup, audit link sumber, pemeriksaan akses akun/Admin, dan audit sampel arsip.
- Setiap perubahan skema: perbarui migration ledger, data model, checks, dan Implementation Status.

## 15. Papan kerja awal

Urutan issue/pekerjaan yang disarankan:
1. P0.1 — D1 schema inventory dan migration ledger read-only.
2. P0.2 — Backup/export dan restore drill.
3. P0.3 — Audit autentikasi, session, Admin authorization, CORS, rate limit.
4. P0.4 — Public endpoint visibility regression tests.
5. P1.1 — Identity claim evidence + append-only claim history.
6. P1.2 — Admin review actions: request info, approve, reject, dispute.
7. P2.1 — Provenance API dan sumber per entitas/klaim.
8. P2.2 — UI sumber dan status verifikasi pada detail arsip.
9. P3.1 — Rights/permission workflow per media.
10. P4.1 — Reconciliation ledger seluruh 587 baris.
11. P5.1 — Pencarian lintas entitas dan audit UI/mobile.
12. P6.1 — Registry sumber institusi dan prosedur kontribusi riset.

Setiap pekerjaan harus memiliki issue/PR terpisah, acceptance criteria, dan hasil tes.

## 16. Referensi internal

- [Master Revision Baseline](MASTER_REVISION_BASELINE.md)
- [Arsip Principles and Flowcharts](ARSIP_PRINCIPLES_AND_FLOWCHARTS.md)
- [Archive Provenance Ledger](ARCHIVE_PROVENANCE_LEDGER.md)
- [Product Specification](PRODUCT_SPEC.md)
- [Data Model](DATA_MODEL.md)
- [Production Schema Audit](PRODUCTION_SCHEMA_AUDIT.md)
- [Implementation Status](IMPLEMENTATION_STATUS.md)
- [Licensing Policy](LICENSING_POLICY.md)
- [Migration Plan](MIGRATION_PLAN.md)
- [AGENTS.md](../AGENTS.md)

---

**Pernyataan status:** Master Improvement Plan ini adalah kontrak arah dan acceptance criteria. Ia bukan bukti bahwa seluruh fitur telah selesai, bukan persetujuan migrasi produksi, dan bukan jaminan bahwa layanan gratis memiliki kapasitas tanpa batas.


## 12. Trusted archive acceptance and recovery

Implementation of the second layer is governed by two operational documents:

- [Layer Two: Trusted Archive Acceptance Register](LAYER_TWO_ACCEPTANCE_REGISTER.md) defines the evidence required before provenance, identity, credits, media rights, editorial history, and preservation can be accepted as complete.
- [D1 Backup and Restore Runbook](D1_BACKUP_RESTORE_RUNBOOK.md) defines a protected export and staging restore rehearsal. It does not authorize production restore or migration.

These documents refine the plan's release gates. They do not authorize production D1 writes or establish that the workflows have passed.
