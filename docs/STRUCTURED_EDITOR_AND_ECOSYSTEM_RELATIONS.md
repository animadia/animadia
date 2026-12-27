# Standar Data Terstruktur dan Relasi Ekosistem AnimaSipar

Dokumen ini menjadi spesifikasi untuk pembaruan editor, katalog kreator, studio/institusi, dan pengelolaan aset. Implementasi wajib diawali audit skema D1 dan API aktif. Dokumen ini bukan izin untuk mengubah tabel produksi tanpa backup, migrasi kompatibel, dan pemeriksaan data.

## 1. Prinsip utama
- Data pilihan editor tidak boleh bergantung pada teks bebas jika nilainya merupakan kategori, jenis entitas, peran, atau relasi.
- Setiap pilihan memakai ID/kode stabil yang disimpan sebagai foreign key atau kode referensi tervalidasi. Label hanya untuk tampilan.
- Nama orang, studio, organisasi, dan karya adalah entitas tersendiri. Relasi antarmereka disimpan sebagai relasi, bukan digabung menjadi satu kolom teks.
- Satu karya dapat memiliki banyak kreator, banyak studio/instansi, banyak kategori, dan banyak sumber.
- Status verifikasi data, klaim pengelolaan profil, dan hak cipta tetap terpisah.

## 2. Editor berbasis pilihan terkontrol
Ganti kolom teks bebas yang bersifat taksonomis dengan dropdown/searchable select yang mengambil pilihan dari referensi terkelola.

### Karya / film
- Kategori arsip: pilih satu atau lebih dari delapan kategori arsip AnimaSipar. Simpan archive_category_id melalui tabel relasi karya-kategori.
- Kategori produksi: pilihan terkontrol tersendiri, jangan disamakan dengan kategori arsip.
- Teknik animasi, format, platform distribusi, status verifikasi, dan status publikasi masing-masing memiliki daftar referensi sendiri.
- Pilihan Lainnya membuka usulan nilai baru, bukan langsung membuat kategori resmi. Usulan masuk review editor.

### Kredit kreator
- Cari dan pilih orang dari direktori people/profil kreator, bukan mengetik daftar nama ke satu kolom.
- Tambahkan beberapa orang dengan tombol Tambah kredit.
- Setiap baris kredit wajib menunjuk satu person_id dan satu credit_role_id; dapat ditambahkan urutan kredit, catatan sumber, dan status verifikasi.
- Peran menggunakan kamus ID: sutradara, penulis, produser, animator 2D, animator 3D, storyboard artist, character designer, background artist, compositor, editor, pengisi suara, dan peran lain yang disahkan pengelola.
- Satu orang dapat memiliki beberapa peran pada satu karya. Jangan menyatukan beberapa orang ke satu label tim.
- Jika orang belum ada, editor dapat mengusulkan entitas orang baru melalui form terstruktur. Jangan membuat duplikat otomatis.

### Studio, institusi, dan mitra produksi
- Cari dan pilih organisasi dari direktori organizations, lalu simpan relasi melalui tabel penghubung karya-organisasi.
- Satu karya dapat terhubung ke beberapa studio/institusi dengan peran relasi: studio produksi, rumah produksi, co-production, institusi pendidikan, fasilitas/lab, publisher, distributor, atau kontribusi teknis.
- Kelompok organisasi dan jenis organisasi dipilih dari kamus ID, mengikuti taksonomi ekosistem 14 kelas.
- Jangan menganggap organisasi pendidikan sebagai studio produksi hanya karena karya dibuat sebagai tugas kampus. Simpan konteks peran relasinya.
- Jika organisasi belum ada, ajukan entitas baru dan jalankan pemeriksaan duplikasi sebelum disimpan.

## 3. Struktur relasi yang dituju
Audit dan rekonsiliasi dengan tabel yang sudah ada sebelum menambah tabel. Struktur konseptual:
- people dan people_name_aliases
- organizations
- films
- credit_roles (kamus peran)
- archive_categories (kamus kategori arsip)
- production_categories (kamus kategori produksi)
- animation_techniques (kamus teknik)
- film_credits (film_id, person_id, credit_role_id, credit_order, source_id, verification_status)
- film_organizations (film_id, organization_id, relationship_role_id, source_id, verification_status)
- film_archive_categories (film_id, archive_category_id)
- organization_types / ecosystem_entity_classes
- sources atau ledger provenance yang sudah ada.

Nama tabel/kolom di atas bersifat target konseptual, bukan pernyataan bahwa semuanya sudah tersedia. Jangan membuat tabel duplikat sebelum audit skema D1 dan API.

## 4. Alur editor
1. Editor mencari entitas yang sudah ada.
2. Hasil pencarian menampilkan nama, alias, jenis, lokasi, dan status verifikasi agar mudah membedakan entitas.
3. Editor memilih entitas dan menambahkan relasi/peran.
4. Jika tidak ditemukan, editor mengajukan entitas baru dengan sumber bukti.
5. Sistem memeriksa duplikasi berdasarkan nama normalisasi, alias, domain resmi, dan konteks lokasi.
6. Usulan kategori/peran baru masuk antrean review, tidak langsung menjadi pilihan resmi.
7. Simpan perubahan dengan audit log dan provenance.
8. Tampilkan label yang jelas untuk nilai belum terverifikasi.

## 5. Logo dan foto profil
- Simpan aset asli dan sumbernya. File asli tidak boleh ditimpa.
- Gunakan SVG/PNG transparan bila tersedia dari sumber resmi.
- Untuk logo berlatar, buat turunan transparan melalui proses image segmentation/background removal yang mempertahankan detail dan alpha channel.
- Pemrosesan otomatis harus menghasilkan preview before/after dan tombol setujui/tolak. Jika kualitas tidak aman, gunakan gambar asli dalam bingkai netral.
- Terapkan aturan tampilan seragam di semua kartu direktori, overlay detail studio/institusi, dan informasi produksi di halaman karya.
- object-fit: contain menjaga rasio, tetapi tidak menghapus latar yang sudah menjadi bagian piksel gambar.
- Jangan menghapus latar dengan CSS blend mode sebagai solusi universal. Warna logo dan detail dapat ikut hilang.

## 6. Migrasi data lama
- Pertahankan kolom legacy sebagai fallback selama masa transisi.
- Rekonsiliasi nama gabungan kreator satu per satu. Pemisahan nama otomatis hanya kandidat; nama orang dan perannya perlu verifikasi sumber.
- Jangan mengubah teks studio lama menjadi relasi organisasi jika identitasnya ambigu.
- Buat laporan nilai yang belum dipetakan, duplikat potensial, dan relasi tanpa sumber.
- Jalankan migrasi staging, uji API lama/baru, backup, lalu migrasi produksi hanya setelah disetujui.

## 7. Kriteria penerimaan
- Dua atau tiga kreator pada satu karya tampil sebagai kartu/label orang yang terpisah.
- Setiap kredit memiliki peran sendiri; peran yang tidak diketahui tidak ditebak.
- Editor dapat memilih orang dan organisasi dari direktori yang dapat dicari, serta menambahkan lebih dari satu relasi.
- Kategori, teknik, format, dan jenis organisasi berasal dari referensi berkode/ID, bukan string bebas.
- Setiap relasi dapat ditelusuri ke sumber dan status verifikasi.
- Logo transparan tampil tanpa latar yang tidak diinginkan pada seluruh komponen; aset asli tetap tersimpan.
- Tidak ada data arsip, profil, atau hak akses lama yang hilang akibat migrasi.