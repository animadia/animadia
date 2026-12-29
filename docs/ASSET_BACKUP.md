# Backup aset (poster dan logo)

Satu file per klik dari Admin > **Backup aset**. Tidak ada jadwal atau tombol massal.
Cron poster yang lama tidak diubah.

## Mengaktifkan
1. Backup D1.
2. Jalankan `database/migrations/0015_asset_backups.sql` (hanya menambah tabel).
3. Pastikan Worker API punya `GITHUB_TOKEN` (Contents: Read and write) dan `GITHUB_REPOSITORY`.

## Syarat sebuah file dicadangkan
Media di `media_assets`, belum diarsipkan, disetujui, dan status haknya
`permission_granted`, `licensed`, atau `public_domain`. Selain itu dicatat **Dilewati**.

## Penyimpanan
Branch `animasipar-asset-backup`, `backups/<jenis>/<id entitas>/<peran>/<sha256>.<ext>`.
File tidak pernah ditimpa atau dihapus; isi baru menjadi file baru. Sumber tidak disentuh.

**Perhatian:** jika repositori publik, isi branch ini juga bisa dibaca publik.

## Batas
- PNG/JPG/WebP sampai 1 MB.
- Logo di `website/assets/Logo` yang belum menjadi baris `media_assets` tidak punya
  status hak di D1, sehingga belum dicadangkan lewat fitur ini (checksum-nya tercatat di registri logo).
- Pemulihan dilakukan manual dari branch backup.
