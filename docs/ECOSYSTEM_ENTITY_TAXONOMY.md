# Taksonomi Direktori Ekosistem AnimaSipar

**Status:** standar klasifikasi usulan untuk pengumpulan dan kurasi data; bukan bukti bahwa semua kelas sudah tersedia pada UI atau database produksi.

## Tujuan
Direktori Studio & Institusi dikembangkan menjadi **Direktori Ekosistem Animasi**. Cakupannya meliputi pelaku produksi, pendidikan, komunitas, riset, dukungan industri, dan lembaga publik yang memiliki hubungan yang dapat dibuktikan dengan animasi Indonesia.

Satu entitas dapat memiliki satu kelas utama dan beberapa peran. Jangan memaksa semua aktivitasnya menjadi satu jenis.

## 1. Kelas entitas utama

| Kode | Kelas entitas | Definisi dan cakupan | Contoh subjenis |
|---|---|---|---|
| STU | Studio Animasi | Unit/tim yang secara berkelanjutan mengembangkan atau memproduksi animasi. | 2D, 3D, stop-motion, motion design, studio independen |
| PRD | Rumah Produksi | Badan usaha atau unit produksi yang mengelola produksi audiovisual, termasuk animasi. | production house, rumah produksi film/iklan |
| IND | Independen / Kolektif | Praktisi, tim informal, atau kolektif independen yang berkarya tanpa harus berbentuk badan usaha. | animator independen, duo kreator, collective, micro-studio |
| COM | Komunitas | Jejaring berbasis minat, profesi, wilayah, atau praktik animasi. | komunitas animator, komunitas regional, komunitas kampus |
| ORG | Organisasi & Asosiasi | Organisasi profesi, asosiasi, perkumpulan, atau jaringan formal. | asosiasi industri, perkumpulan profesi |
| SMK | SMK & Sekolah Kejuruan | Sekolah menengah/kejuruan dengan pembelajaran animasi atau bidang terkait yang relevan. | SMK Animasi, multimedia, DKV dengan bukti kegiatan animasi |
| UNI | Perguruan Tinggi | Universitas, politeknik, akademi, atau perguruan tinggi lain yang terkait pendidikan/produksi/riset animasi. | universitas, politeknik, akademi, sekolah tinggi |
| INS | Institut | Institut sebagai jenis kelembagaan pendidikan/riset; catat nama dan status resminya. | institut seni, institut teknologi, institut desain |
| PRO | Program Pendidikan & Pelatihan | Program yang diselenggarakan institusi atau organisasi, bukan otomatis entitas institusi tersendiri. | program studi, konsentrasi, kursus, bootcamp, workshop |
| LAB | Laboratorium & Pusat Riset | Unit riset, laboratorium, pusat studi, atau fasilitas eksperimental terkait animasi. | lab animasi, computer graphics, motion capture |
| INC | Inkubator & Akselerator | Program/unit pendampingan pengembangan usaha, talenta, atau proyek animasi. | inkubator bisnis kreatif, akselerator studio, residency |
| GOV | Lembaga Pemerintah & Publik | Kementerian, dinas, badan, unit, atau lembaga publik dengan program/kebijakan/dukungan terkait animasi. | lembaga kebudayaan, badan riset, dinas |
| FND | Yayasan & Lembaga Nirlaba | Yayasan atau organisasi nirlaba yang mendukung pendidikan, kebudayaan, riset, atau produksi animasi. | yayasan pendidikan, yayasan seni |
| SUP | Pendukung Industri | Penyedia layanan atau infrastruktur yang mendukung rantai produksi/distribusi animasi. | post-production, VFX, sound, rendering, distribusi, lokalisasi |

STU dan PRD tidak selalu sama. Studio menggambarkan unit/praktik produksi; rumah produksi menggambarkan organisasi/usaha yang mengelola produksi. Satu entitas dapat memiliki kelas utama dan peran tambahan bila bukti mendukung.

## 2. Peran ekosistem (multi-select, bukan kelas)

| Kode | Peran |
|---|---|
| PRODUCTION | Mengembangkan atau memproduksi karya |
| SERVICE | Menyediakan layanan teknis/produksi |
| EDUCATION | Pendidikan formal |
| TRAINING | Pelatihan nonformal |
| RESEARCH | Riset dan pengembangan |
| COMMUNITY | Membangun jejaring/komunitas |
| ADVOCACY | Advokasi dan representasi profesi |
| FUNDING | Pendanaan, hibah, sponsor |
| INCUBATION | Inkubasi dan akselerasi |
| DISTRIBUTION | Distribusi, penjualan, agregasi |
| EXHIBITION | Pemutaran, pameran, festival |
| PRESERVATION | Arsip dan pelestarian |
| POLICY | Kebijakan dan dukungan publik |
| TALENT_DEVELOPMENT | Pengembangan talenta |
| FACILITY | Menyediakan fasilitas/peralatan |

Satu entitas dapat memiliki beberapa peran. Peran harus memiliki bukti atau sumber; jangan menebak berdasarkan nama entitas.

## 3. Hubungan dengan Indonesia

Gunakan satu atau lebih hubungan yang spesifik, bukan label kebangsaan yang disimpulkan.

- BASED_IN_INDONESIA: berbasis/beroperasi di Indonesia.
- INDONESIAN_FOUNDED: didirikan oleh pihak Indonesia, jika dapat diverifikasi.
- INDONESIAN_CREATOR_LED: dipimpin kreator Indonesia, jika dapat diverifikasi.
- INDONESIA_OPERATIONS: memiliki kegiatan/operasi di Indonesia.
- INDONESIA_EDUCATION: menyelenggarakan pendidikan/pelatihan animasi di Indonesia.
- INDONESIA_RESEARCH: melakukan riset animasi terkait Indonesia.
- INDONESIA_COLLABORATION: kolaborasi terdokumentasi dengan pihak Indonesia.
- INDONESIA_DISTRIBUTION: mendistribusikan/menayangkan karya di Indonesia.
- OTHER_DOCUMENTED_LINK: hubungan lain yang dijelaskan dan diberi sumber.

Entitas asing tidak otomatis menjadi entitas Indonesia hanya karena pernah bekerja dengan pihak Indonesia. Catat hubungan kolaborasinya secara transparan.

## 4. Status data

| Field | Nilai yang disarankan | Makna |
|---|---|---|
| record_status | candidate, needs_review, verified, disputed, inactive, merged | Status kurasi identitas entitas |
| source_status | sourced, partial, missing | Kelengkapan sumber |
| logo_status | not_provided, pending_review, approved, rejected, restricted | Status media logo, terpisah dari status entitas |
| activity_status | active, inactive, unknown | Status aktivitas, hanya jika ada bukti |

Data kandidat tidak otomatis dipublikasikan sebagai fakta terverifikasi. Logo memerlukan pemeriksaan sumber, atribusi, dan izin penggunaan yang sesuai. URL publik bukan izin untuk menyalin aset.

## 5. Field minimum setiap entitas
- Nama resmi atau nama yang digunakan publik.
- Kelas utama dan subjenis.
- Peran ekosistem (boleh lebih dari satu).
- Hubungan dengan Indonesia dan penjelasannya.
- Kota/provinsi/negara (gunakan unknown bila tidak diketahui).
- Website atau akun resmi, bila ditemukan.
- Sumber untuk setiap klaim penting: URL, judul/penerbit, tanggal akses, ringkasan bukti.
- Status kurasi dan catatan ketidakpastian.
- Logo URL hanya jika ditemukan dari sumber yang dapat diatribusikan; jangan mengambil logo dari hasil pencarian gambar tanpa memeriksa asal dan ketentuan penggunaannya.

## 6. Aturan deduplikasi dan kehati-hatian
1. Jangan membuat entitas baru hanya karena variasi ejaan, akun media sosial, cabang, atau nama jurusan.
2. Simpan nama alternatif/alias dan hubungkan ke satu identitas kanonis setelah pemeriksaan.
3. Cabang kampus, fakultas, jurusan, program studi, laboratorium, dan institusi induk dapat menjadi record terpisah hanya jika memiliki identitas dan sumber cukup; hubungkan dengan relasi PART_OF atau OPERATED_BY.
4. Program bukan otomatis institusi. Catat penyelenggara dan periode program bila diketahui.
5. Individu independen jangan otomatis diklasifikasikan sebagai studio atau badan usaha.
6. Jangan menyimpulkan kepemilikan hak cipta dari status pendiri, kontributor, pengelola akun, atau anggota.
7. Jangan mengarang tahun berdiri, alamat, jumlah anggota, status aktif, badan hukum, atau relasi organisasi.
8. Simpan kandidat yang belum lengkap dengan status yang jujur untuk pemeriksaan editor.

## 7. Hubungan data yang disarankan
- PART_OF: unit/program merupakan bagian dari institusi.
- OPERATED_BY: program/fasilitas dijalankan oleh organisasi.
- COLLABORATES_WITH: kolaborasi terdokumentasi.
- FORMERLY_KNOWN_AS: nama sebelumnya.
- BRANCH_OF: cabang dari entitas induk.
- SUPPORTS: mendukung produksi/pendidikan/riset.
- PRODUCED_WITH: keterlibatan produksi pada karya tertentu.

Relasi harus memiliki sumber dan rentang waktu bila relevan.

## 8. Catatan implementasi
Dokumen ini menetapkan kosakata pengumpulan data. Sebelum menambahkan enum, kolom, atau tabel ke D1, audit skema yang sedang digunakan dan buat migrasi aditif yang teruji. Jangan mengubah empat jenis akun yang telah ada (consumer, creator, studio, community) hanya untuk menambah kelas direktori. Kelas entitas direktori bukan jenis akun pengguna.
