# AnimaSipar - Database & Katalog Film Animasi Indonesia (Indonesian Animation Archive)

**AnimaSipar** adalah platform direktori, arsip digital, dan mesin pencari terbuka untuk menemukan berbagai **film animasi Indonesia**. Proyek ini menghimpun lebih dari **600+ judul karya animasi lokal** beserta profil kreator, animator, studio, dan komunitas di baliknya.

🌐 **Jelajahi Katalog Film Animasi:** [https://animasipar.id](https://animasipar.augies270.workers.dev)

---

## Mengapa AnimaSipar Dibuat?

Banyak karya animasi lokal berkualitas—mulai dari proyek tugas akhir kampus hingga pemenang festival—yang sulit ditemukan karena tersebar di berbagai platform. **AnimaSipar** hadir sebagai satu pintu pencarian untuk:

* **Pencarian Film Animasi Lokal:** Menemukan daftar judul film animasi buatan anak bangsa lengkap dengan tahun rilis, sinopsis, dan kredit pembuatnya.
* **Referensi Tugas Akhir (TA) & Skripsi Animasi:** Kumpulan arsip karya pelajar SMK dan mahasiswa jurusan animasi/DKV dari berbagai universitas di Indonesia.
* **Direktori Studio & Animator Indie:** Mengenal studio animasi Indonesia, rumah produksi, hingga kreator independen dan komunitas daerah.
* **Jejak Film Pendek & Festival:** Dokumentasi animasi pendek yang pernah tayang di festival film nasional maupun internasional.

---

## Fitur Utama

* **Pencarian Cepat & Terstruktur:** Cari 600+ data karya animasi berdasarkan judul film, nama kreator, nama studio, tahun produksi, atau kategori karya.
* **Profil Ekosistem Animasi:** Mendukung 4 jenis identitas pengguna: **Penonton** (*Consumer*), **Kreator/Animator** (*Creator*), **Studio** (*Studio/Rumah Produksi*), dan **Komunitas** (*Community*).
* **Arsip Terverifikasi:** Memisahkan data mentah, catatan induk (*canonical records*), dan status verifikasi untuk menjaga keakuratan informasi sejarah animasi Indonesia.

---

## Arsitektur & Struktur Repositori

Bagi pengembang atau kontributor data, repositori ini menyimpan kode sumber penuh dan arsip data terbuka:

* `website/` — Antarmuka katalog publik, halaman pencarian, panel Admin, dan Visual Editor.
* `api/` — Layanan backend berbasis Cloudflare Worker API (`https://workers.dev`).
* `database/` — Skema migrasi database D1 dan skrip pengecekan integritas.
* `source/` — Kode sumber referensi React.
* `data/` — Dataset induk (*master archive workbook*) dan audit sinkronisasi 587+ catatan sumber.
* `docs/` — Dokumentasi teknis, model data, kebijakan lisensi, dan catatan pengembangan.

## Direktori Ekosistem Animasi

Direktori Studio & Institusi dikembangkan menuju direktori ekosistem yang mencakup studio, rumah produksi, pelaku independen, komunitas, asosiasi, sekolah, perguruan tinggi, institut, program pendidikan, laboratorium, inkubator, lembaga publik, yayasan, dan pendukung industri.

- [Taksonomi kelas entitas dan peran ekosistem](docs/ECOSYSTEM_ENTITY_TAXONOMY.md)
- [Panduan riset dan pengumpulan data untuk Meta AI](docs/META_AI_ECOSYSTEM_RESEARCH_GUIDE.md)
- [Template CSV penambahan entitas](data/templates/ECOSYSTEM_ENTITY_INTAKE_TEMPLATE.csv)

Kelas entitas direktori berbeda dari empat jenis akun pengguna. Data baru harus disertai sumber, status kandidat/verifikasi, dan pemeriksaan duplikasi. Dokumen dan template ini belum melakukan impor atau perubahan ke database produksi.

## Tata Kelola dan Arah Pengembangan

Gunakan [AnimaSipar Master Improvement Plan](docs/ANIMASIPAR_MASTER_IMPROVEMENT_PLAN.md) sebagai acuan prioritas, kriteria penerimaan, keamanan, provenance, hak cipta, dan status implementasi. Dokumen ini membedakan rencana dari fitur yang sudah terbukti berjalan.

## Panduan Teknis (Developer)

### Kebutuhan Sistem
* Node.js 18+
* Python 3.10+ (untuk menjalankan skrip audit data)

### Validasi Kode Lokal
```bash
node --check api/animasipar-api-worker-system-v1.js
python scripts/audit_source.py
```

Baca [AGENTS.md](AGENTS.md) dan [CONTRIBUTING.md](CONTRIBUTING.md) untuk standar penulisan kode, prosedur migrasi database, serta panduan kontribusi.

## Lisensi & Hak Cipta Karya

Kode perangkat lunak dan dokumentasi teknis dalam repositori ini dirilis di bawah **Lisensi MIT** (lihat file [LICENSE](LICENSE)).

*Catatan Hak Cipta:* Lisensi MIT hanya berlaku untuk kode aplikasi. Seluruh judul film, poster, trailer, logo studio, dan materi audio-visual yang tercatat di dalam database tetap menjadi hak cipta penuh milik masing-masing kreator, mahasiswa, institusi, atau studio pembuatnya.
- [AnimaSipar Master Improvement Plan](docs/ANIMASIPAR_MASTER_IMPROVEMENT_PLAN.md)
- [Layer Two: Trusted Archive Acceptance Register](docs/LAYER_TWO_ACCEPTANCE_REGISTER.md)
- [D1 Backup and Restore Runbook](docs/D1_BACKUP_RESTORE_RUNBOOK.md)
- [D1 Read-only Schema Preflight](docs/D1_SCHEMA_PREFLIGHT.md)
- [Archive reconciliation](docs/ARCHIVE_RECONCILIATION.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md)
- [Production deployment and D1 schema audit](docs/PRODUCTION_SCHEMA_AUDIT.md)
- [Licensing policy](docs/LICENSING_POLICY.md)
- [IP Archive: hak cipta dan pencatatan DJKI](docs/IP_ARCHIVE_RIGHTS.md)
- [Deployment identity](docs/DEPLOYMENT_IDENTITY.md)
- [Repository and production migration plan](docs/MIGRATION_PLAN.md)
- [Baseline review](docs/BASELINE_REVIEW.md)
