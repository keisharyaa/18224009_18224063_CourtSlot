# CourtSlot

CourtSlot adalah aplikasi reservasi fasilitas publik untuk Tugas 2 TST × PWAM. Fasilitas, lokasi, akun seed, dan biaya contoh adalah data demo fiktif. Implementasi saat ini memisahkan Core reservasi, layanan Rencana Kunjungan, dan aplikasi Expo; rancangan domain yang lebih luas ada di [proposal DDD](docs/Proposal_CourtSlot_DDD.md) dan tidak semuanya sudah diimplementasikan.

## Status dan akses

Menurut verifikasi pemilik pada 10 Desember 2026, Core STB, Integrator Docker laptop dalam mode real, HTTPS, APK EAS, serta alur pada HP dan emulator telah berhasil diuji. Build APK EAS: `31b3c1b5-79ec-459c-a563-0e9c06f381a8`. Bukti rinci, commit image aktif, dan hasil uji perlu dilampirkan saat pengumpulan; status API Registry, VM cadangan, video, serta PDF final belum dikonfirmasi.

| Layanan | Base URL | Pemeriksaan |
| --- | --- | --- |
| Core | `https://courtslot.stei.fun` | `/api/health`, `/api/docs`, `/api/openapi.json` |
| Integrator melalui gateway | `https://courtslot.stei.fun/api/integrator` | `/api/integrator/api/health` |

Base URL saja boleh menghasilkan 404. Mobile memanggil `https://courtslot.stei.fun/api/integrator/api/v1/home` dan `/api/integrator/api/v1/visit-plan`. Booking tetap langsung ke Core dengan bearer token pengguna. Tiga endpoint partner Core memakai `X-API-Key`: `GET /api/public/facilities`, `GET /api/public/facilities/{facility_id}`, dan `GET /api/public/facilities/{facility_id}/availability`. Key AERIVA, LocalLoop, dan Integrator berbeda dan disampaikan melalui kanal privat. Lihat [kontrak API](docs/api-contract.md), [keputusan kontrak](docs/contract-decisions.md), dan [katalog JSON](docs/api_catalog.json).

## Arsitektur operasional

```mermaid
flowchart LR
  APK[APK Expo Android] --> HTTPS[HTTPS courtslot.stei.fun]
  HTTPS --> GW[Nginx gateway di STB Armbian]
  GW --> Core[Core FastAPI di STB]
  Core --> DB[(SQLite volume persisten)]
  GW -->|/api/integrator/| Tail[Tailscale ke laptop]
  Tail --> Integrator[Integrator Docker mode real]
  Integrator --> Core
  Integrator --> AERIVA
  Integrator --> LocalLoop
```

Deployment STB yang dilaporkan pemilik memakai gateway host port 80, rate limit partner dengan `burst=10`, dan route `/api/integrator/` ke laptop melalui Tailscale pada port 18100. Alamat Tailscale adalah konfigurasi host, bukan default umum di repo. Laptop, Docker, dan Tailscale harus tetap hidup agar Rencana Kunjungan dapat menghubungi Integrator; Core reservasi tetap layanan tersendiri. [Panduan deployment](docs/deployment-stb.md) menjelaskan konfigurasi lokal, backup SQLite, verifikasi, dan rollback. `compose.yaml` adalah baseline; override STB dibuat lokal dari template.

## Menjalankan lokal

- Core: gunakan Python 3.12, instal `backend/requirements-dev.txt` pada virtual environment, set `COURTSLOT_DB_PATH` dan `COURTSLOT_TOKEN_SECRET` secara lokal, lalu dari `backend/` jalankan `python -m app.seed` dan `python -m uvicorn app.main:app --reload --port 8000`. Seed idempotent dan tidak menimpa reservasi. Tes: `python -m pytest -q`.
- Integrator: isi root `.env` dari nama variabel pada `integrator/.env.example`, set `INTEGRATION_MODE=real` untuk mitra nyata atau `mock` untuk fixture berlabel, lalu jalankan `docker compose -f compose.integrator.yaml up -d --build integrator`. Tes dari `integrator/`: `python -m pytest -q`.
- Mobile: lihat [README mobile](mobile/README.md). Build APK memakai profil `release-apk` di `mobile/eas.json`; URL publik tertanam saat bundling EAS, tanpa key backend.

Jangan commit `.env`, token, key, database, atau backup. `PAYMENT_MODE=sandbox` hanya mensimulasikan status/hold pembayaran; **tidak memproses uang**. Core mendukung slot eksklusif dan kapasitas, kalender, reservasi atomik, kuota, reschedule, pembatalan, dan simulasi pembayaran warga. Rencana Kunjungan hanya membaca sumber mitra; hasil AERIVA/LocalLoop tidak mengubah booking. API/UI admin, petugas, check-in, penutupan resmi otomatis, dan notifikasi belum tersedia sebagai alur lengkap.

## Pengumpulan

[Bahan README.pdf](docs/submission/README-draft.md) dan [daftar gap bukti](docs/submission/release-checklist.md) memisahkan hasil yang dilaporkan sudah berhasil dari bukti yang masih perlu dilampirkan. Akun demo publik: **[isi setelah akun demo non-pribadi ditetapkan]**; jangan menaruh password akun nyata di repository.