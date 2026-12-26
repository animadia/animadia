# Prinsip Arsip AnimaSipar dan Flowchart Operasional

**Tujuan:** menjadikan prinsip arsip sebagai aturan yang dapat diterapkan pada data, UI, API, Admin, dan kontribusi. Dokumen ini melengkapi Product Spec, Data Model, Licensing Policy, dan Master Revision Baseline. Ia tidak mengubah status fitur menjadi "selesai" hanya karena diagram tersedia.

## Prinsip yang mengikat

1. **Provenance per klaim.** Simpan sumber, judul sumber, URL, tanggal pemeriksaan, pencatat, catatan, dan bukti yang mendukung klaim. Pisahkan sumber primer, sumber sekunder, keterangan narasumber, dan interpretasi.
2. **Tambah, jangan hapus.** Koreksi membuat versi/entri audit baru. Jangan menimpa sumber mentah, nama asli, atau jejak keputusan.
3. **Hak tetap pada pemilik.** Hak cipta karya, poster, logo, cuplikan, dan dokumentasi tidak berpindah ke AnimaSipar karena dicatat. Hak software MIT tidak melisensikan materi pihak ketiga.
4. **Identitas bukan sekadar nama.** Profil arsip, akun, klaim identitas, hubungan kredit, dan kewenangan edit merupakan entitas/keputusan berbeda.
5. **Ketidakpastian harus terlihat.** Jangan menebak nama kreator, tahun, status produksi, alias, atau peran studio. Gunakan needs_review/unverified dan catatan ketidakpastian.
6. **Verifikasi dan publikasi terpisah.** Karya publik mensyaratkan published + verified + tidak diarsipkan. Media memiliki pemeriksaan hak/persetujuan tersendiri.
7. **Relasi memiliki peran.** Catat production, co-production, school_project, commissioner, distributor, funding, support, dan peran lain secara eksplisit; jangan menyimpulkan kepemilikan dari kredit.
8. **Koreksi dan keberatan dapat ditelusuri.** Catat pelapor, bukti, ruang lingkup, tindakan sementara, reviewer, keputusan, alasan, dan pemberitahuan.
9. **Hormati komunitas dan konteks.** Atribusi kolektif, karya kampus, pengetahuan komunitas, dan konteks budaya tidak boleh dipaksa menjadi satu pemilik tunggal.
10. **Fitur selesai hanya setelah end-to-end.** UI, API, database, otorisasi, validasi, error handling, audit trail, dan tes harus berjalan bersama.

## Flowchart 1 — Penemuan sumber hingga publikasi

```mermaid
flowchart TD
  A[Sumber ditemukan] --> B[Catat URL, judul, tanggal, pencatat, bukti]
  B --> C[Cocokkan judul, alias, tahun, kreator, organisasi]
  C --> D{Kecocokan dan bukti cukup?}
  D -- Tidak / ambigu --> E[Kandidat needs_review]
  E --> F[Minta bukti tambahan, pertahankan data mentah]
  D -- Ya --> G[Siapkan rekaman kanonis dan relasi]
  F --> H[Review fakta, kredit, sumber, dan hak media]
  G --> H
  H --> I{Layak diverifikasi dan diterbitkan?}
  I -- Belum --> J[Draft / unverified / needs_review]
  I -- Ya --> K[verified + published + tidak diarsipkan]
  K --> L[Tampil di katalog publik]
  J --> M[Antrean review dan riwayat keputusan]
```

## Flowchart 2 — Klaim identitas dan kewenangan

```mermaid
flowchart TD
  A[Kreator / studio / komunitas mengajukan klaim] --> B[Catat akun, entitas, bukti, pernyataan]
  B --> C[Validasi identitas dan hubungan dengan entitas]
  C --> D{Bukti cukup?}
  D -- Belum --> E[needs_information]
  D -- Tidak --> F[rejected + alasan]
  D -- Ya --> G[Verifikasi akun / klaim identitas]
  G --> H{Butuh hak kelola?}
  H -- Tidak --> I[Profil terhubung, tanpa hak edit otomatis]
  H -- Ya --> J[Ajukan membership / permission terpisah]
  J --> K{Disetujui pengelola?}
  K -- Tidak --> L[Tolak / minta informasi + audit]
  K -- Ya --> M[Berikan hak sesuai peran dan ruang lingkup]
  I --> N[Semua perubahan tetap diaudit]
  M --> N
```

## Flowchart 3 — Koreksi, sengketa, dan pembatasan

```mermaid
flowchart TD
  A[Laporan koreksi / keberatan hak] --> B[Catat kasus, bukti, pelapor, waktu]
  B --> C{Risiko mendesak?}
  C -- Ya --> D[Batasi sementara materi yang disengketakan]
  C -- Tidak --> E[Masuk antrean pemeriksaan]
  D --> F[Review sumber, izin, kredit, dan tanggapan]
  E --> F
  F --> G{Keputusan}
  G -- Koreksi --> H[Catat versi lama, versi baru, alasan, reviewer]
  G -- Pembatasan --> I[Atur akses / publikasi, simpan dasar]
  G -- Tidak terbukti --> J[Tutup dengan alasan dan jalur banding]
  H --> K[Beritahu pelapor dan simpan audit]
  I --> K
  J --> K
```

## Pemetaan fitur ke fondasi proyek

| Fitur / prinsip | Fondasi yang sudah ditemukan | Pekerjaan lanjutan |
|---|---|---|
| Status verifikasi dan publikasi film | Gate publik di API dan Admin film | Uji konsistensi seluruh endpoint publik dan kasus arsip |
| Sumber dan provenance | Tabel `sources`, source fields pada Admin | Tampilkan sumber per klaim di detail; tanggal cek dan klasifikasi bukti |
| Hak dan metadata media | `media_assets`, dokumentasi/video rights metadata | Satu panel hak media yang konsisten dan bukti izin yang dapat ditinjau |
| Akun dan klaim identitas | v8 accounts, identity claim requests, contribution claims | Uji seluruh tipe akun dan verifikasi klaim secara end-to-end |
| Izin edit | permission requests, memberships, content edit permissions | Uji scope, pencabutan akses, dan audit tiap perubahan |
| Kontribusi dan koreksi | v8 contributions, Admin review queue | Tambah case history, alasan keputusan, notifikasi, dan jalur keberatan |
| Riwayat arsip | Archive metadata dan sebagian audit operasional | Bangun revision ledger generik untuk film, people, organizations, events, media |
| Rekonsiliasi data | Workbook 587 baris dan reconciliation report | Pemetaan satu per satu ke D1; jangan impor massal atau menghapus duplikat |
| Flowchart | Belum ditemukan kumpulan diagram operasional di repositori saat audit | Diagram ini menjadi sumber acuan; jaga sinkron dengan implementasi |

## Aturan visibilitas publik

Film tampil di katalog publik hanya jika seluruh syarat berikut terpenuhi:

- `publication_status = 'published'`
- `verification_status = 'verified'`
- `archived_at IS NULL`

Poster, video, dokumentasi, dan media lain harus melewati pemeriksaan hak/persetujuan masing-masing. Status verified pada film tidak otomatis memberikan izin untuk menayangkan media.

## Urutan implementasi

**Tahap 1 — Tutup celah fondasi:** audit D1 dan endpoint produksi; uji klaim akun, permission, kontribusi, serta konsistensi visibility gate.

**Tahap 2 — Provenance terlihat:** tampilkan sumber dan status bukti pada detail karya; pisahkan fakta, klaim, dan catatan editorial.

**Tahap 3 — Case management:** satukan koreksi, sengketa hak, permintaan pembatasan, dan permintaan informasi dalam antrean Admin dengan riwayat keputusan.

**Tahap 4 — Revision ledger:** catat versi sebelum/sesudah, alasan, pelaku, waktu, dan referensi kasus. Migrasi harus additive, diuji pada salinan D1, dan memiliki rollback.

**Tahap 5 — Rekonsiliasi 587 catatan:** buat laporan mapping lengkap sebelum mengimpor atau menerbitkan catatan yang belum terverifikasi.

Jangan jalankan migrasi D1 atau mengubah data produksi sebagai bagian dari penambahan dokumentasi ini. Setiap fitur yang dibangun selanjutnya harus melalui backup, staging, tes otorisasi, tes endpoint publik, dan smoke test.
