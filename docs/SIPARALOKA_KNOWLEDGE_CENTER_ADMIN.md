# Menghubungkan Knowledge Center Siparaloka ke Admin AnimaSipar

Knowledge Center tampil sebagai modul **Knowledge Center** pada sidebar Admin AnimaSipar. Browser memakai sesi Admin AnimaSipar yang sudah ada. API AnimaSipar memvalidasi sesi tersebut, lalu meneruskan permintaan ke Siparaloka melalui secret server-to-server. Token Siparaloka tidak pernah dikirim ke browser.

## Konfigurasi secret

Sesudah Siparaloka AI Worker berhasil dideploy, buat satu token acak:

```bash
openssl rand -hex 32
```

Simpan nilai yang sama pada dua Worker:

**Siparaloka AI Worker** (dijalankan dari repo `animadia/Siparaloka`):

```bash
npx wrangler@4 secret put KB_ADMIN_TOKEN --config wrangler.jsonc
```

**AnimaSipar API Worker** (dijalankan dari folder `api` repo ini):

```bash
npx wrangler@4 secret put SIPARALOKA_KB_ADMIN_TOKEN --config wrangler.jsonc
```

Jangan memasukkan token ke file konfigurasi, commit, halaman HTML, atau JavaScript publik. Alamat Worker Siparaloka berada pada variable `SIPARALOKA_KB_API_BASE` di `api/wrangler.jsonc`.

Sesudah mengubah file API Worker, workflow Deploy AnimaSipar API akan menerbitkannya. Secret tetap disimpan di Cloudflare dan tidak perlu ditambahkan ke GitHub Actions.

## Fungsi yang tersedia

- Melihat dokumen Knowledge Base dengan filter status, domain, pencarian teks, dan pagination.
- Menambahkan sumber serta dokumen sebagai draft.
- Mengedit dokumen selama masih draft.
- Memverifikasi dokumen, menerbitkan, mengarsipkan, mengembalikan ke review, menolak, atau menandai sebagai diperdebatkan.
- Setiap keputusan review membutuhkan reviewer dan alasan; API Siparaloka mencatatnya pada audit log.

Dokumen baru tidak dapat langsung dipublikasikan. Dokumen harus diverifikasi terlebih dahulu, lalu diterbitkan secara terpisah. Record yang belum terverifikasi tidak masuk retrieval publik.

## Jika panel menampilkan error

- `knowledge_proxy_not_configured`: secret `SIPARALOKA_KB_ADMIN_TOKEN` belum dipasang pada API Worker AnimaSipar.
- `admin_not_configured`: secret `KB_ADMIN_TOKEN` belum dipasang pada Siparaloka AI Worker.
- `knowledge_database_not_ready`: migrasi D1 Siparaloka belum diterapkan.
- `knowledge_upstream_unavailable`: Siparaloka Worker belum terdeploy atau sedang tidak merespons.

Jangan menyalin token ke laporan error atau screenshot.
