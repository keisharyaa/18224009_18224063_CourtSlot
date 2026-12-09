# Runbook deployment STB — CourtSlot Core

## Batas deployment

Compose utama hanya berisi tiga service: `core-service`, `gateway` (Nginx), dan `tunnel` (Cloudflare). Integrator **tidak** dijalankan pada STB; deploy di server/laptop terpisah dengan `compose.integrator.yaml`. Mobile/Expo tidak dibangun atau dijalankan di STB. SQLite hanya berada pada volume persisten Core, tidak ada port database yang dipublikasikan.

File Compose dan Nginx adalah konfigurasi yang harus diverifikasi operator sebelum deployment. Tidak ada perubahan live yang dilakukan oleh dokumen ini. Tunnel memerlukan pemetaan hostname/origin yang sudah dibuat di Cloudflare Dashboard.

## Persiapan manusia (kanal privat)

1. Pesan/konfirmasi nama dan URL service di API Registry, termasuk pemilik dan kontak operasional.
2. Buat Cloudflare Tunnel dan route hostname HTTPS menuju service `gateway:80`; salin token hanya ke environment lokal/STB, jangan ke repo atau chat.
3. Minta key CourtSlot yang terpisah untuk AERIVA dan LocalLoop. Simpan pada environment Core; buat key tambahan `COURTSLOT_PARTNER_API_KEY` khusus Integrator dan pasangkan sebagai `COURTSLOT_PARTNER_API_KEY` pada host Integrator. Semua key dapat dicabut dengan mengganti nilainya dan restart service terkait.
4. Pastikan URL dasar/key resmi AERIVA dan LocalLoop diperoleh dari pemilik melalui kanal privat. URL contoh kontrak adalah target rancangan, bukan endpoint yang telah diverifikasi.
5. Buat nilai `COURTSLOT_TOKEN_SECRET` acak minimal 32 karakter. Isi variabel yang diperlukan pada environment deployment berdasarkan `.env.example`; jangan menyalin nilai rahasia ke dokumentasi. Pastikan `PAYMENT_MODE=sandbox` hanya untuk demo status, bukan transaksi uang.

## Validasi dan start

Dari root repository, validasi tanpa menampilkan konfigurasi penuh:

```powershell
docker compose config --quiet
docker compose -f compose.integrator.yaml config --quiet
```

Jalankan hanya setelah review konfigurasi dan backup data:

```powershell
docker compose up --build -d
docker compose ps
```

Pastikan health Core dari host:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

Setelah route tunnel dan TLS dikonfigurasi manusia, verifikasi dari jaringan eksternal:

```powershell
curl.exe -fsS https://<nama>.stei.fun/api/health
```

Jangan mengisi `<nama>` sebelum hostname Registry/tunnel benar-benar ditetapkan. Uji `/api/docs` dan endpoint publik dengan key uji yang tidak dicetak ke log. Compose syntax valid bukan bukti tunnel/TLS/Registry/partner berhasil.

## Gateway, rate limit, dan akses

Nginx meneruskan request ke Core dan menerapkan limit sekitar 60 request/menit per nilai `X-API-Key` pada `/api/public/`. Aplikasi Core juga membatasi key per proses. Bila memakai beberapa worker/replica, rate limiting aplikasi saat ini tidak dibagi bersama; gateway tetap menjadi batas ingress. Key hilang/tidak valid ditolak Core dengan 401 (atau 503 bila key server belum dikonfigurasi). Jangan buka port SQLite atau API port selain jalur loopback/gateway yang disetujui.

## Data dan backup SQLite

Volume `courtslot_data` menyimpan `/data/courtslot.sqlite3`. Sebelum update schema, lakukan backup SQLite dengan Online Backup API setelah memastikan nama file backup baru dan ruang penyimpanan cukup:

```powershell
docker compose exec -T core-service python -c "import sqlite3; source=sqlite3.connect('/data/courtslot.sqlite3'); target=sqlite3.connect('/data/courtslot-backup-YYYYMMDD.sqlite3'); source.backup(target); target.close(); source.close()"
docker compose exec -T core-service python -c "import sqlite3; db=sqlite3.connect('/data/courtslot-backup-YYYYMMDD.sqlite3'); print(db.execute('PRAGMA quick_check').fetchone()[0]); db.close()"
```

Hasil `quick_check` harus `ok`. Simpan salinan backup terpisah dari volume sebelum migrasi. Jangan menyalin file SQLite aktif memakai file copy biasa. Migrasi harus diuji pada salinan berisi data lama; jangan menghapus volume sebagai langkah rollback.

## Integrator di luar STB

Pada host terpisah, gunakan `compose.integrator.yaml` dan konfigurasi `integrator/.env.example` sebagai daftar nama variabel. Atur `INTEGRATION_MODE=mock` untuk fixture lokal atau `real` dengan key dari pemilik layanan; URL default mode real mengikuti konfigurasi terbaru (`courtslot.stei.fun`, `apayapapaya.stei.site`, `localloop.stei.fun`) dan dapat dioverride. `COURTSLOT_PARTNER_BASE_URL`, `COURTSLOT_PARTNER_API_KEY`, `AERIVA_BASE_URL`, `AERIVA_API_KEY`, `LOCALLOOP_BASE_URL`, dan `LOCALLOOP_API_KEY` hanya tersedia di host Integrator. Integrator menerima parameter non-identitas; ia tidak menerima JWT/identitas warga dan tidak memiliki hak booking.

Integrasi `real` tidak boleh disebut berhasil sebelum request nyata dilakukan dengan key resmi dan responsnya diverifikasi. Mode mock tidak membutuhkan kredensial partner. Bukti uji/log hanya mencatat nama sumber, status, durasi, dan waktu; jangan log key, token, atau data warga.

## Belum diverifikasi

- Registry, hostname publik, DNS/TLS, tunnel, firewall STB, dan pemulihan backup.
- Nilai kredensial resmi AERIVA/LocalLoop maupun koneksi partner real.
- Penempatan integrator di luar STB dan mode real.

Catat hasil manual dengan timestamp dan pemilik tindakan; jangan menyimpulkan deployment sukses hanya dari `docker compose config --quiet`.
