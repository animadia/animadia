# Panduan Meta AI: Penambahan Data Direktori Ekosistem AnimaSipar

Gunakan:
- Taksonomi kelas: ECOSYSTEM_ENTITY_TAXONOMY.md
- Template input: ../data/templates/ECOSYSTEM_ENTITY_INTAKE_TEMPLATE.csv

## Instruksi riset
Temukan organisasi, institusi, komunitas, studio, rumah produksi, pelaku independen, sekolah, program pendidikan, laboratorium, inkubator, lembaga publik, yayasan, dan pendukung industri yang memiliki hubungan terdokumentasi dengan animasi Indonesia.

### Cakupan pencarian
- Studio, production house, micro-studio, collective, animator independen.
- Komunitas lokal, asosiasi profesi, organisasi industri.
- SMK, sekolah kejuruan, universitas, politeknik, akademi, institut.
- Program studi, konsentrasi, kelas, kursus, bootcamp, workshop, program pelatihan.
- Laboratorium, pusat studi, kelompok riset, fasilitas animasi.
- Inkubator, akselerator, residency, program pendanaan.
- Kementerian, badan, dinas, lembaga publik, pusat kebudayaan.
- Yayasan dan lembaga nirlaba.
- Penyedia post-production, VFX, sound, rendering, distribusi, lokalisasi, dan layanan produksi.

### Standar bukti
1. Utamakan website resmi, halaman institusi, katalog resmi, publikasi, dokumen pemerintah, pengumuman penyelenggara, atau profil resmi yang dikelola entitas.
2. Gunakan media sosial resmi sebagai sumber pendukung jika website tidak tersedia. Catat URL profil dan tanggal akses.
3. Berita atau direktori pihak ketiga boleh menjadi sumber tambahan, bukan otomatis bukti final.
4. Setiap entitas minimal memiliki satu URL sumber yang mendukung keberadaan dan kelasnya. Untuk klaim hubungan Indonesia, program, atau status aktivitas, catat bukti relevan secara terpisah.
5. Jangan mengarang alamat, tahun berdiri, status badan hukum, jumlah anggota, status aktif, logo, atau hubungan dengan Indonesia.
6. Jangan menyimpulkan bahwa kontributor atau pengelola akun adalah pemilik hak cipta.
7. Jangan mengunduh atau mengunggah ulang logo. Catat URL sumber logo dan tandai untuk pemeriksaan editor; URL logo tidak berarti izin penggunaan.
8. Jangan mengubah kandidat menjadi verified. Gunakan candidate atau needs_review.
9. Hindari duplikasi. Periksa nama alternatif, singkatan, nama lama, cabang, fakultas, jurusan, program studi, dan organisasi induk.
10. Program, jurusan, lab, cabang, dan institusi induk bukan selalu entitas yang sama. Gunakan relasi PART_OF, OPERATED_BY, atau BRANCH_OF.

### Kode kelas
Gunakan hanya kode yang didefinisikan dalam taksonomi:
STU, PRD, IND, COM, ORG, SMK, UNI, INS, PRO, LAB, INC, GOV, FND, SUP.

### Format keluaran
Isi satu baris CSV per entitas menggunakan semua kolom dalam template. Jangan mengubah nama kolom atau urutannya. Pisahkan beberapa peran dengan tanda titik koma. Pisahkan URL media sosial dengan tanda titik koma.

Jika informasi tidak ditemukan, biarkan kosong. Jangan mengisi dengan perkiraan. Tambahkan catatan ketidakpastian pada notes dan turunkan confidence.

### Definisi confidence
- high: sumber primer resmi secara langsung mendukung nama, kelas, dan hubungan yang dicatat.
- medium: sumber primer hanya sebagian tersedia atau perlu satu sumber pendukung tambahan.
- low: bukti sekunder/terbatas; tetap kandidat dan jangan dipublikasikan sebagai terverifikasi.

### Yang harus dikembalikan
1. CSV sesuai template.
2. Ringkasan sumber dan metode pencarian.
3. Daftar entitas yang diduga duplikat, jangan gabungkan otomatis.
4. Daftar klaim yang masih perlu diverifikasi.
5. Daftar entitas yang memiliki logo beserta sumber URL logo, tanpa menyalin file logo.

Jangan menulis langsung ke database produksi atau mengganti workbook induk. Serahkan hasil sebagai batch kandidat untuk direview dan direkonsiliasi oleh pengelola AnimaSipar.

## Standar pendataan kreator dan kredit karya

- Satu orang harus menjadi satu entitas/person record, bukan satu string gabungan seperti "Nama A, Nama B & Nama C (tim)".
- Jika satu karya melibatkan 2, 3, atau lebih orang, keluarkan setiap orang sebagai baris/entitas kreator tersendiri dan hubungkan semuanya ke karya yang sama.
- Catat peran setiap orang secara terpisah dan spesifik hanya jika didukung sumber: sutradara, penulis, animator 2D, animator 3D, storyboard artist, character designer, background artist, compositor, editor, produser, pengisi suara, dan peran lain yang benar-benar tercatat.
- Jangan otomatis memberi semua orang label "Sutradara / Kreator". Jika peran tidak diketahui, gunakan status "Peran belum tercatat" dan jangan menebak.
- Jangan menganggap nama kolektif/tim sebagai individu. Jika sumber hanya menyebut tim, catat sebagai entitas kolektif atau kredit tim, lalu hubungkan individu hanya jika ada bukti.
- Simpan nama asli yang ditemukan, variasi nama/alias, sumber bukti, dan tingkat verifikasi. Jangan menggabungkan dua orang bernama mirip tanpa bukti identitas.
- Untuk CSV hasil riset, gunakan satu baris per orang-kredit dengan kolom pengenal karya, nama individu, peran, URL bukti, dan status verifikasi. Jangan menggabungkan banyak nama dalam satu sel.

## Standar logo dan foto profil entitas

- Catat URL sumber gambar, pemilik/penerbit sumber, alt text, dan status izin/persetujuan bila diketahui.
- Prioritaskan aset transparan (SVG/PNG dengan alpha) dari sumber resmi.
- Jangan menyimpulkan latar gambar dapat dihapus hanya dengan CSS. Jika gambar memiliki latar yang menyatu, tandai sebagai "perlu pemrosesan aset".
- Pemrosesan latar harus menghasilkan turunan transparan, mempertahankan bentuk, warna, teks, detail kecil, dan ruang negatif logo. Simpan file asli sebagai sumber dan jangan pernah menimpa sumber.
- Jangan menghapus latar otomatis jika hasilnya berisiko menghilangkan bagian logo. Kirim ke antrean pemeriksaan editor.
- Jangan membuat logo pengganti, menebak logo, atau mengubah identitas visual.
- Hak penggunaan gambar harus tetap dicatat terpisah dari status verifikasi identitas entitas.
