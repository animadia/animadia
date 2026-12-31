# Arsip IP: metadata hak cipta dan pencatatan DJKI

## Tujuan

Arsip IP mencatat karya dan riwayat informasinya, termasuk komik, cerita, karakter, animasi, gim, dan bentuk karya lain. Pencatatan metadata di AnimaSipar bukan pendaftaran hak cipta, bukan pemeriksaan hukum, dan bukan penetapan pemilik hak.

Hak cipta dan pencatatan DJKI harus dibedakan. Kolom DJKI hanya merekam status pencatatan yang diinformasikan dan bukti yang tersedia. Status "tercatat" tidak dengan sendirinya membuktikan bahwa satu pihak memiliki seluruh unsur atau seluruh hak atas suatu IP.

## Field baru

| Field | Makna |
|---|---|
| `work_format` | Bentuk karya: comic, character, story, animation, game, other. |
| `rights_holder_name` | Nama pemegang hak yang dinyatakan atau didukung bukti. Bukan kesimpulan otomatis dari kredit produksi. |
| `rights_status` | Status informasi hak: unknown, creator_claimed, evidence_reviewed, licensed, disputed, public_domain_claimed. |
| `rights_evidence_url` | Tautan HTTPS ke bukti atau sumber yang mendukung informasi hak. |
| `rights_license_name` | Nama lisensi jika relevan. |
| `rights_notes` | Catatan atribusi, batas hak, komponen karya, dan ketidakpastian. |
| `djki_recordation_status` | unknown, not_recorded, submitted, recorded, rejected. |
| `djki_recordation_number` | Nomor pencatatan yang tersedia. Wajib diisi ketika status recorded. |
| `djki_recordation_url` | Tautan HTTPS ke bukti pencatatan. |

Catatan internal `rights_notes` hanya tersedia di Admin dan tidak dikirim oleh endpoint daftar/detail IP publik. Tautan bukti yang dimasukkan ke kolom URL dapat tampil pada detail IP publik, jadi jangan menaruh tautan dokumen privat di sana.

## Prinsip pengisian

1. Jangan menyamakan kreator, produser, studio, penerbit, dan pemegang hak. Simpan peran sesuai sumber.
2. Jangan menetapkan pemilik hanya berdasarkan kredit film atau organisasi yang mengarsipkan karya.
3. Gunakan `creator_claimed` untuk klaim yang belum diverifikasi dan `evidence_reviewed` hanya setelah bukti diperiksa.
4. Gunakan `public_domain_claimed` sebagai klaim yang perlu ditinjau, bukan deklarasi otomatis bahwa karya bebas digunakan.
5. Catat sengketa dengan `disputed`; jangan menyembunyikan ketidakpastian dalam catatan umum.
6. Hak dapat berbeda untuk cerita, karakter, ilustrasi, musik, rekaman, dan adaptasi. Catat batas komponen di `rights_notes` sampai model hak per komponen tersedia.
7. Verifikasi data dan publikasi tetap terpisah dari status hak cipta. Entri yang terverifikasi secara bibliografis tidak otomatis memiliki izin untuk semua penggunaan medianya.

## Migrasi 0018

Migrasi `database/migrations/0018_ip_rights_metadata.sql` bersifat aditif. Kolom status baru mendapat default konservatif `unknown` untuk kedua status pada baris lama. Migrasi tidak mengubah nama, pemilik, kredit, status publikasi, atau isi entri IP yang sudah ada.

### Pemeriksaan setelah migrasi

Jalankan pada salinan database terlebih dahulu:

```sql
PRAGMA table_info(ip_registry);

SELECT
  COUNT(*) AS total,
  SUM(CASE WHEN rights_status = 'unknown' THEN 1 ELSE 0 END) AS rights_unknown,
  SUM(CASE WHEN djki_recordation_status = 'not_recorded' THEN 1 ELSE 0 END) AS djki_not_recorded
FROM ip_registry;
```

Bandingkan jumlah baris sebelum dan sesudah migrasi. Migrasi produksi hanya boleh dilakukan setelah backup, pengujian salinan D1, pre-check, dan post-check sesuai runbook. Commit source code atau lolos tes lokal bukan bukti bahwa migrasi produksi sudah dijalankan.
