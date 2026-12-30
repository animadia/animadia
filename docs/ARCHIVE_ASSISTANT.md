# Tanya Arsip AI AnimaSipar

Status: prototipe beta pada branch feat/archive-ai-assistant.

## Tujuan

Menyediakan halaman percakapan untuk bertanya tentang arsip animasi Indonesia. Jawaban dihasilkan dari catatan publik yang relevan, bukan dari seluruh isi workbook yang belum diterbitkan.

## Batas data

- Film hanya diambil dari record yang berstatus published, verified, dan belum diarsipkan.
- Direktori organisasi dan acara membawa status verifikasi yang tersimpan; status tersebut disampaikan apa adanya.
- Setiap jawaban menampilkan daftar record yang dipakai, ID, dan tautan sumber HTTPS jika tersedia.
- Jika record tidak ditemukan, asisten harus mengatakannya dan tidak menyimpulkan bahwa karya/orang tersebut tidak ada.
- Sinopsis, catatan, dan teks sumber diperlakukan sebagai data, bukan instruksi bagi model.
- Tidak ada perubahan tabel, migrasi D1, pengubahan data produksi, penyimpanan percakapan, atau API key yang ditanam di browser.

## Menjalankan

1. Pastikan konfigurasi api/wrangler.jsonc memiliki binding Workers AI bernama AI.
2. Deploy API Worker melalui alur deployment AnimaSipar yang sudah digunakan.
3. Deploy website Worker agar website/ai.html tersedia di /ai.html.
4. Buka https://animasipar.augies270.workers.dev/ai.html.

Model awal: @cf/google/gemma-4-26b-a4b-it. Model berjalan melalui binding env.AI; tidak ada credential provider di dalam repository.

## Kuota dan biaya

Cloudflare Workers AI menyediakan alokasi gratis harian yang bergantung pada plan. Periksa dashboard Workers AI sebelum mengumumkan fitur ini ke publik. Permintaan berlebih pada plan Free dapat gagal; penggunaan di atas alokasi gratis pada plan Paid dapat dikenakan biaya.

## Status verifikasi

Kode sumber dan tes kontrak tidak membuktikan bahwa binding Cloudflare sudah aktif atau endpoint sudah dideploy. Uji endpoint, jawaban model, sumber rujukan, dan perilaku live harus dilakukan setelah deployment.
