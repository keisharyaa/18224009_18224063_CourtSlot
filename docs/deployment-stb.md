# Deployment CourtSlot: STB dan laptop

Status 10 Desember 2026 menurut pemilik: Core STB, Integrator Docker laptop mode real, HTTPS, dan APK telah diuji pada HP/emulator. Dokumen ini adalah runbook konfigurasi; tidak menjalankan deployment. Lokasi repo STB yang dilaporkan: `/mnt/katalogku-data/projects/courtslot`. STB juga menjalankan proyek katalog lain; jalankan Compose hanya dari repo CourtSlot dan jangan memakai `down -v`, `prune`, atau menghapus image/volume proyek lain.

## Jalur trafik saat ini

- Core FastAPI + SQLite persisten + gateway Nginx + Cloudflare Tunnel berada di STB Armbian. Core publik: `https://courtslot.stei.fun`; health `/api/health`, OpenAPI `/api/openapi.json`, Swagger `/api/docs`.
- Gateway STB memakai host port 80 dan `burst=10` untuk `/api/public/`. `compose.yaml` repository masih baseline dengan port gateway default 8081 dan Nginx `burst=0`; nilai STB tidak boleh disamakan dengan default tanpa override.
- Integrator Docker mode `real` berada di laptop Windows. Gateway meneruskan `/api/integrator/` melalui Tailscale ke laptop port 18100, lalu prefix tersebut dihapus sebelum request sampai pada FastAPI Integrator. URL publik health: `https://courtslot.stei.fun/api/integrator/api/health`; API home/visit-plan memakai `/api/integrator/api/v1/...`. Base URL boleh 404.
- Alamat Tailscale laptop dapat berubah dan tidak dicatat dalam repo. Laptop, Docker Desktop, container Integrator, dan Tailscale harus hidup agar Rencana Kunjungan tersedia. Booking Core tetap terpisah. Tailscale port 18100 harus benar-benar meneruskan ke Integrator port 8100; mekanisme serve/proxy aktual diverifikasi operator.

## Konfigurasi STB lokal tanpa IP privat di Git

Salin [template Nginx](../deploy/nginx/courtslot.stb.conf.example) menjadi `deploy/nginx/courtslot.stb.conf` **di STB saja**, lalu ganti `__INTEGRATOR_TAILSCALE_HOST__` dengan alamat Tailscale laptop yang benar. File hasilnya diabaikan Git. Salin [template override Compose](../compose.stb.example.yaml) menjadi `compose.stb.local.yaml`; file lokal itu juga diabaikan Git. Pada `.env` STB, isi `COURTSLOT_GATEWAY_PORT=80` dan secret yang diperlukan melalui kanal privat. Jangan menimpa `.env` yang sudah aktif. `docker compose -f compose.yaml -f compose.stb.local.yaml config --quiet` memeriksa sintaks tanpa mencetak secret.

Template dipakai untuk mendokumentasikan dan mereproduksi konfigurasi; jangan menerapkannya pada deployment aktif tanpa membandingkan file, route Cloudflare, port 80, dan Compose project yang sedang digunakan. `network_mode: host` pada tunnel sudah ada di `compose.yaml`. Origin tunnel host-network menuju gateway loopback port 80 perlu diverifikasi pada konfigurasi Cloudflare; nama service Docker bukan hostname pada host-network.

## Kunci dan URL

Core membaca `COURTSLOT_AERIVA_API_KEY`, `COURTSLOT_LOCALLOOP_API_KEY`, dan `COURTSLOT_PARTNER_API_KEY` untuk endpoint partner. Integrator memakai `COURTSLOT_PARTNER_API_KEY` yang sama dengan key yang diterima Core publik, serta `AERIVA_API_KEY` dan `LOCALLOOP_API_KEY` untuk request outbound. Integrator wajib `INTEGRATION_MODE=real` dan `COURTSLOT_PARTNER_BASE_URL=https://courtslot.stei.fun`; URL AERIVA/LocalLoop mengikuti konfigurasi lokal terbaru dan kontrak mitra. Semua nilai key, `COURTSLOT_TOKEN_SECRET`, dan token tunnel hanya di `.env` host atau pengelola secret, bukan mobile/Git. Setelah mengganti env, container terkait harus dibuat ulang. `docker compose config --quiet` tidak membuktikan key diterima; uji endpoint partner terautentikasi tanpa menulis key di log.

Cloudflare pernah menolak User-Agent `Python-urllib` default dengan 403/error 1010. Integrator yang teruji berhasil memakai HTTP client aplikasinya; untuk probe manual gunakan User-Agent deskriptif dan jangan menyimpulkan kegagalan key dari 1010. Catat HTTP dan status sumber tanpa mencetak header rahasia.

## Backup, pembaruan, dan rollback Core

Sebelum membangun image baru, catat commit repo, image ID container aktif, tag rollback, `docker compose ps`, versi schema (`PRAGMA user_version`), jumlah reservasi, ruang disk, dan mount volume. Commit repo tidak membuktikan isi image bila image tanpa label revision. SQLite berada di `/data/courtslot.sqlite3` pada volume persisten Core. Buat backup dengan SQLite Online Backup API saat DB aktif, periksa `PRAGMA quick_check=ok`, lalu `docker cp` hasil backup ke lokasi **di luar volume**. Jangan `cp` database SQLite aktif sebagai pengganti Online Backup API. Simpan identitas backup bersama commit dan image ID.

Pada pembaruan yang dilaporkan pemilik, schema sudah v5, `quick_check` ok, dan 12 reservasi tetap utuh. Itu bukan bukti restore/rollback. Image lama v4 menolak schema v5; rollback binary ke v4 memerlukan restore backup pra-migrasi dalam jendela pemeliharaan dan dapat menghilangkan transaksi setelah backup. Jangan melakukan rollback database otomatis saat ada booking baru. Perintah rinci harus mengikuti image, volume, dan kondisi layanan yang sedang aktif.

Untuk operasi CourtSlot berikutnya, gunakan nama Compose project yang sama dengan container aktif; jalankan hanya service yang diperlukan. Core dan gateway dapat dibangun/dibuat ulang dengan `docker compose -f compose.yaml -f compose.stb.local.yaml build core-service gateway` lalu `up -d --no-deps --force-recreate core-service gateway` setelah backup dan review. Jangan menyentuh proyek katalog lain. Tunnel hanya dibuat ulang jika rute dan dampaknya telah diperiksa.

## Smoke test setelah perubahan

```sh
curl -fsS http://127.0.0.1:8000/api/health
curl -fsS http://127.0.0.1:80/api/health
curl -fsS https://courtslot.stei.fun/api/health
curl -fsS https://courtslot.stei.fun/api/integrator/api/health
curl -fsS -o /dev/null -w '%{http_code}\n' https://courtslot.stei.fun/api/docs
```

Uji juga ketiga endpoint partner dengan `X-API-Key` masing-masing melalui kanal aman, lalu Integrator `/api/v1/home` dan `/api/v1/visit-plan` dalam mode `real`, memeriksa status CourtSlot/AERIVA/LocalLoop per sumber. Health 200 saja tidak membuktikan integrasi. Bukti HP/emulator dan identitas build EAS disimpan untuk submission, tanpa data pribadi atau secret.