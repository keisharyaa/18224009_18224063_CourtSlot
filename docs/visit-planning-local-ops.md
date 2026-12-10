# Rencana Kunjungan, kapasitas, dan operasi lokal

> Operasi release 10 Desember 2026: pemilik telah melaporkan Core STB, Integrator real di laptop, HTTPS, serta APK/HP/emulator berhasil. Jalur publik dan ketergantungan Tailscale didokumentasikan di `docs/deployment-stb.md`. Bagian di bawah menjelaskan perilaku API dan operasi lokal; contoh localhost bukan URL APK release.

## Status implementasi

Implementasi lokal saat ini berisi:

- Core menerima `EXCLUSIVE_SLOT` dan `CAPACITY_BASED`; reservasi `CONFIRMED` dan `PENDING_PAYMENT` dihitung sebagai hold di dalam transaksi `BEGIN IMMEDIATE` sebelum insert/update.
- Migrasi SQLite v3–v5 mempertahankan fasilitas, unit, akun, dan reservasi; v4 menambah metadata katalog/policy serta indeks partial eksklusif, v5 menambah tabel pembayaran sandbox dan status reservasi yang diperlukan.
- Seed menambahkan `Ruang baca bersama` sebagai unit demo kapasitas 8. Angka ini hanya data demo, bukan kebijakan permanen. Data seed lama tidak ditimpa.
- `unit_booking_policies` menyimpan jendela, kuota mingguan, batas reschedule, pembatalan bebas sanksi, dan `payment_hold_minutes`; nilai `NULL` berarti tidak dibatasi. Seed menyediakan default yang dapat diubah per unit, termasuk H-14, kuota mingguan, dan hold pembayaran.
- Reservasi dapat dijadwal ulang melalui Core secara atomik. Kegagalan validasi/kapasitas tujuan tidak mengubah reservasi asal.
- Audit lokal mencatat booking, pembatalan, reschedule, expiry hold, dan konfirmasi pembayaran sandbox tanpa mengirim identitas reservasi melalui endpoint partner.
- Pembayaran sandbox menghitung biaya di Core, menahan slot sampai expiry, dan tidak memproses dana. UI wajib menyatakan “Mode simulasi, tidak ada uang yang diproses”.
- Service Integrator adalah FastAPI terpisah di direktori `integrator/`. Ia hanya membaca tiga sumber dan tidak membuat/mengubah reservasi.
- Tiga endpoint partner CourtSlot tetap pada path dan bentuk respons yang disepakati. Availability kini melaporkan agregat kapasitas aktual.

Belum tersedia: UI/API pengelolaan kebijakan, role admin/petugas dan cakupan kewenangan, penutupan resmi fasilitas/unit, walk-in, check-in/no-show, koreksi petugas, notifikasi, dan laporan. Tabel policy saat ini dapat dikonfigurasi oleh proses administrasi database; jangan menampilkan fungsi admin sebagai fitur mobile.

## Integrator API

Base URL lokal Compose: `http://127.0.0.1:8100`. Health: `GET /api/health`; OpenAPI: `/api/openapi.json`; Swagger UI: `/api/docs`.

### `GET /api/v1/visit-plan`

Query wajib `start` dan `end` berupa ISO 8601 dengan offset/`Z`, rentang positif maksimal 31 hari. Parameter opsional:

| Parameter | Fungsi |
|---|---|
| `city` | Filter fasilitas CourtSlot berdasarkan kota |
| `facility_id` | Meminta detail dan availability fasilitas terpilih |
| `unit_id` | Filter opsional atas slot agregat pada unit yang dipilih; bukan operasi booking |
| `event_location` | Filter teks lokasi LocalLoop; bukan koordinat |
| `event_id` | Meminta detail acara LocalLoop terpilih |
| `lat`, `lon` | Pasangan koordinat WGS84 yang telah dipilih/dikonfirmasi pengguna |

Contoh lokal (tanggal contoh, tidak menghubungi mitra eksternal jika URL/key tidak disetel):

```text
GET http://127.0.0.1:8100/api/v1/visit-plan?start=2026-12-05T00%3A00%3A00Z&end=2026-12-06T00%3A00%3A00Z&city=Bandung&facility_id=fac-bandung-lapangan
```

Respons sukses mengandung:

```json
{
  "window": {"start": "...", "end": "..."},
  "sources": {
    "courtslot": {"status": "ok", "cached": false, "stale": false, "updated_at": "...", "error_code": null, "message": null},
    "aeriva": {"status": "unavailable", "cached": false, "stale": false, "updated_at": null, "error_code": "LOCATION_REQUIRED", "message": "..."},
    "localloop": {"status": "ok", "cached": false, "stale": false, "updated_at": "...", "error_code": null, "message": null}
  },
  "facilities": {"items": [], "selected": null},
  "availability": null,
  "environment": null,
  "events": {"items": [], "selected": null}
}
```

`status` sumber adalah `ok`, `stale`, `unavailable`, atau `not_covered`. HTTP 200 tetap digunakan bila sumber eksternal gagal; detail tiap sumber ada pada `sources` dan data sumber lain tetap dikembalikan. Respons AERIVA tanpa periode yang mencakup rentang diperlakukan `not_covered` dan assessment/rekomendasi tidak ditampilkan. Nilai kosong/insufficient-data tidak pernah dipetakan menjadi `Good`. Invalid range/pasangan koordinat menghasilkan 400; validasi tipe/rentang query FastAPI dapat menghasilkan 422.

`facilities.items` dan `availability.slots` mengikuti API partner CourtSlot. `environment` memisahkan assessment dan recommendations AERIVA. `events.items` dan `events.selected` berasal dari LocalLoop; keberadaan acara tidak berarti pengguna telah mendaftar. Tidak ada pencocokan otomatis antara teks lokasi LocalLoop dan fasilitas CourtSlot.

Koordinat dari fasilitas hanya digunakan setelah pengguna memilih fasilitas, dan berlabel `selected_courtslot_facility`. Koordinat acara hanya dikirim setelah pengguna mengisi pasangan koordinat secara eksplisit; teks LocalLoop tidak pernah diubah menjadi koordinat. Assessment/recommendation AERIVA bukan keputusan resmi penutupan. Booking tetap harus memakai autentikasi warga dan `POST /api/v1/reservations` pada Core.

### Adapter, cache, dan privasi

Integrator mengirim `X-API-Key` server-side ke CourtSlot/AERIVA/LocalLoop. Timeout permintaan maksimal 10 detik; GET mencoba ulang paling banyak satu kali pada kegagalan jaringan, 502/503/504, atau 429 bila `Retry-After` masih masuk anggaran waktu. Cache dalam memori maksimal lima menit dan dipendekkan bila header expiry provider menetapkan usia lebih pendek. Cache lama yang dipakai saat gagal ditandai `stale` dan menyimpan waktu fetch terakhir. Cache hilang saat proses restart; tidak ada data atau credential partner yang ditulis ke disk.

Mobile hanya menerima base URL Integrator dan data hasil agregasi. API key partner maupun signing secret token tidak masuk ke bundle mobile. Integrator tidak menerima token warga, tidak menjadi sumber kebenaran reservasi, dan tidak memiliki operasi booking/cancel.

## Konfigurasi dan menjalankan lokal

Gunakan `integrator/.env.example` sebagai daftar nama variabel. Gabungkan konfigurasi itu ke root `.env` lokal secara manual; jangan menimpa `.env` yang sudah ada. Jangan mencetak atau commit nilai rahasia.

- `INTEGRATION_MODE=mock|real`. `mock` adalah default aman dan menggunakan fixture lokal tanpa koneksi keluar; `real` menggunakan URL default terbaru (`https://courtslot.stei.fun`, `https://apayapapaya.stei.site`, `https://localloop.stei.fun`) atau override environment. `COURTSLOT_PARTNER_BASE_URL` mengarah ke Core yang dapat dijangkau host Integrator.
- `COURTSLOT_PARTNER_API_KEY` adalah key terpisah milik Integrator; Core menerima key ini selain dua key AERIVA/LocalLoop yang harus berbeda dan dapat dicabut masing-masing.
- `AERIVA_API_KEY` dan `LOCALLOOP_API_KEY` wajib diisi dari pemilik layanan/Registry dan hanya dipakai Integrator. URL default dapat di-override lewat `AERIVA_BASE_URL`/`LOCALLOOP_BASE_URL`. Pada uji lokal 9 Desember 2026, kedua sumber merespons HTTP 200 dengan key konsumen resmi; hasil ini bukan bukti staging atau produksi CourtSlot.
- `COURTSLOT_TOKEN_SECRET` diperlukan Core untuk login warga, bukan Integrator. Jangan kirim token warga ke Integrator.
- `INTEGRATOR_BIND_PORT` default 8100. Compose mengikat Core 8000 dan Integrator 8100 hanya ke `127.0.0.1`; keduanya tidak terbuka ke internet secara default.

Urutan lokal:

```powershell
# dari root repository, setelah konfigurasi lokal tersedia

docker compose config --quiet
docker compose -f compose.integrator.yaml config --quiet
docker compose up --build -d
docker compose exec core-service python -m app.seed
docker compose -f compose.integrator.yaml up --build -d
docker compose ps
```

Seed aman dijalankan ulang dan tidak menimpa unit yang sudah ada. Periksa health:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
Invoke-RestMethod http://127.0.0.1:8100/api/health
```

Untuk menjalankan mobile, set `EXPO_PUBLIC_API_URL` ke Core dan `EXPO_PUBLIC_INTEGRATOR_URL` ke Integrator. Android emulator standar dapat memakai `http://10.0.2.2:8100`; web/iOS simulator lokal memakai `http://127.0.0.1:8100`. Compose sengaja hanya bind ke loopback; perangkat fisik perlu jalur LAN lokal yang disetujui (misalnya menjalankan service host dengan aturan firewall lokal atau binding LAN sementara), dan jangan membuka port ke internet. URL tersebut bukan rahasia. CORS origin web dapat diatur melalui `INTEGRATOR_CORS_ORIGINS`.

Tes mock Integrator (tidak memanggil jaringan/API mitra): dari `integrator/`, gunakan interpreter dengan dependencies backend-dev atau environment Python yang memiliki requirements Integrator dan pytest:

```powershell
..\backend\.venv\Scripts\python.exe -m pytest -q
```

Handler `httpx.MockTransport` memverifikasi agregasi CourtSlot, AERIVA, LocalLoop, header server-side, koordinat yang dikonfirmasi, retry/cache, dan kegagalan parsial.

## Database, update, dan rollback lokal

Database Core berada di volume Docker `courtslot_data` pada `/data/courtslot.sqlite3`. Integrator tidak membutuhkan volume karena cache hanya in-memory. Sebelum update Core yang mengubah skema, buat backup dengan SQLite Online Backup API (ganti tanggal dengan tanggal operasional dan pastikan nama tujuan belum ada):

```powershell
docker compose exec -T core-service python -c "import sqlite3; source=sqlite3.connect('/data/courtslot.sqlite3'); target=sqlite3.connect('/data/courtslot-backup-YYYYMMDD.sqlite3'); source.backup(target); target.close(); source.close()"
docker compose exec -T core-service python -c "import sqlite3; db=sqlite3.connect('/data/courtslot-backup-YYYYMMDD.sqlite3'); print(db.execute('PRAGMA quick_check').fetchone()[0]); db.close()"
```

Hasil pemeriksaan harus `ok`; simpan salinan backup terpisah dari volume bila melakukan pemeliharaan persisten. Jangan menyalin file database aktif dengan filesystem copy biasa.

Migrasi v4–v5 berjalan otomatis ketika Core mulai dan mempertahankan data versi sebelumnya. Setelah backup dan verifikasi Compose:

```powershell
docker compose up --build -d core-service gateway tunnel
docker compose ps
```

Rollback aplikasi: image schema v4 tidak dapat membuka database schema v5. Jika perlu kembali ke binary lama, hentikan penulisan, pulihkan backup pra-migrasi yang telah diverifikasi, lalu mulai image lama. Transaksi setelah backup akan hilang; jangan menghapus volume sebagai langkah rollback.

## Checklist sebelum deployment eksternal

Deployment STB dan HTTPS telah dilaporkan berhasil oleh pemilik; Integrator tetap berjalan di laptop terpisah. Contoh Compose lokal di atas bukan konfigurasi gateway STB aktual.

Sebelum mendaftarkan atau membuka layanan, operator masih perlu:

1. Memastikan URL resmi, status health/OpenAPI, batas akses, kontak operasional, dan kredensial berbeda dari pemilik CourtSlot, AERIVA, dan LocalLoop melalui kanal privat.
2. Menempatkan Integrator pada host yang disetujui dan dapat menjangkau ketiga provider; mengatur TLS/reverse proxy, CORS origin aplikasi, rate limit ingress, rotasi key, firewall, resource, dan monitoring tanpa mempublikasikan port internal.
3. Mengonfirmasi nama/URL API Registry aktual, menguji HTTPS dari jaringan luar untuk `/api/health`, `/api/docs`, OpenAPI, dan ketiga endpoint partner CourtSlot dengan `X-API-Key` yang benar.
4. Menguji expiry/revocation key, timeout/429/5xx aktual, backup/restore, migrasi dan rollback terhadap salinan database; dokumentasikan bukti waktu dan hasil tanpa mencatat rahasia.
5. Memastikan mobile menggunakan URL HTTPS Integrator/Core yang benar dan tidak menyertakan key partner atau signing secret pada bundle.

Status gateway, tunnel, STB, dan koneksi partner terbaru mengikuti laporan pemilik dan runbook deployment; entri API Registry masih perlu bukti. Tidak ada layanan yang diubah oleh dokumentasi ini.
