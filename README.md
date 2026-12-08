# CourtSlot

CourtSlot adalah rancangan platform reservasi fasilitas publik kota. Warga dapat melihat ketersediaan dan mengajukan reservasi; petugas mencatat pemesanan dari kanal lain dalam kalender yang sama; instansi mengatur fasilitas, kebijakan, dan penutupan resmi. Proyek ini dibuat untuk tugas besar II3160 Teknologi Sistem Terintegrasi dan II3140 Pengembangan Aplikasi Web & Mobile oleh Keisha Daffa Aryani dan Yumna Fathonah Kautsar.

> Status verifikasi: layanan dan deployment lokal perlu diuji pada mesin operator; STB, HTTPS publik, API Registry, serta kredensial partner belum diverifikasi. Fasilitas dan akun pada seed adalah data uji fiktif. Keputusan scope terbaru dan perbedaan dari DDD ada di [docs/ddd-delta.md](docs/ddd-delta.md).

## Menjalankan backend di Windows

Gunakan Python 3.12 atau lebih baru dari direktori root repository:

```powershell
cd D:\CourtSlot-git
py -3.12 -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
$env:COURTSLOT_DB_PATH = 'D:\CourtSlot-git\backend\data\courtslot.sqlite3'
$env:COURTSLOT_AERIVA_API_KEY = '<key-uji-aeriva>'
$env:COURTSLOT_LOCALLOOP_API_KEY = '<key-uji-localloop-berbeda>'
$env:COURTSLOT_TOKEN_SECRET = '<nilai-acak-minimal-32-karakter>'
cd D:\CourtSlot-git\backend
.\.venv\Scripts\python.exe -m app.seed
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Jalankan tes dari `D:\CourtSlot-git\backend` dengan `.\.venv\Scripts\python.exe -m pytest -q`.

Buka `http://127.0.0.1:8000/api/health` dan `http://127.0.0.1:8000/api/docs`. Dokumentasi OpenAPI tersedia di `http://127.0.0.1:8000/api/openapi.json` dan ReDoc di `http://127.0.0.1:8000/api/redoc`. Database berada di path `COURTSLOT_DB_PATH`; bila variabel tidak diisi, default `backend/data/courtslot.sqlite3` saat dijalankan dari folder `backend`. Seed aman dijalankan ulang dan tidak menimpa baris yang sudah ada.

Akun uji warga yang di-seed (data fiktif lokal): `warga-kapasitas@example.test` / `Demo-CourtSlot-2026!`. Akun ini hanya untuk demonstrasi sesi kapasitas; jangan gunakan di deployment publik. Registrasi warga baru tetap tersedia. Peran petugas/admin/operator/analis belum memiliki akun demo karena otorisasi peran belum diimplementasikan.

Compose utama menyiapkan Core, gateway Nginx, dan Cloudflare Tunnel (khusus deployment STB); integrator sengaja dipisahkan ke `compose.integrator.yaml` agar tidak berjalan di STB. `PAYMENT_MODE=sandbox` mengaktifkan simulasi status pembayaran; durasi tahan pembayaran adalah policy per unit (default 15 menit). Untuk lokal tanpa tunnel, jalankan Core langsung dengan langkah Python di atas. Sebelum menjalankan Compose, isi hanya variabel environment yang diperlukan dari `.env.example`; jangan menaruh nilai rahasia di repo. `docker compose config --quiet` memvalidasi format tetapi tidak membuktikan konektivitas maupun deployment.

Tiga endpoint partner mengikuti [kontrak AERIVA](docs/AERIVA_Rancangan_API_Integrasi_Tugas2.md) serta dua path di [catalog antarkelompok](docs/api_catalog.json). Catatan perbedaan dan keputusan ada di [contract-decisions](docs/contract-decisions.md). Tetapkan `COURTSLOT_AERIVA_API_KEY` dan `COURTSLOT_LOCALLOOP_API_KEY` dengan nilai berbeda; Integrator memakai `COURTSLOT_PARTNER_API_KEY` yang terpisah dan dapat dicabut. Kunci dikirim melalui `X-API-Key`; jangan masukkan nilai rahasia ke repo atau aplikasi mobile. Cara partner memperoleh key: hubungi pengelola CourtSlot melalui kanal privat, lalu key dibuat dan disampaikan khusus per mitra.

API Core dan Integrator terdokumentasikan di [docs/api-contract.md](docs/api-contract.md), [docs/mobile-api-draft.md](docs/mobile-api-draft.md), dan [panduan Integrator](docs/visit-planning-local-ops.md). Pembayaran sandbox menggunakan `GET /api/v1/reservations/{id}/payment` dan `POST /api/v1/payments/{id}/confirm`; keduanya mencatat status saja dan UI menyatakan “Mode simulasi, tidak ada uang yang diproses”. Tiga endpoint partner bersifat tetap; keputusan type dan key mitra dicatat di [docs/contract-decisions.md](docs/contract-decisions.md). Integrator hanya menyajikan data CourtSlot, AERIVA, dan LocalLoop; booking dilakukan langsung oleh mobile ke Core API dengan JWT. Status tiap fase yang benar-benar terimplementasi perlu dibandingkan dengan source/tests; daftar fitur yang belum diimplementasikan tidak boleh dipresentasikan sebagai siap.

## Aplikasi mobile

Beranda mobile menggabungkan fasilitas CourtSlot, ringkasan prakiraan AERIVA pada titik referensi kota, acara publik LocalLoop, serta reservasi warga berikutnya. Prakiraan/acara hanya informasi dan tidak mengubah reservasi; pendaftaran acara tetap melalui LocalLoop. Mobile memanggil Core dan Integrator milik proyek, tidak menyimpan API key partner. Integrator default ke `INTEGRATION_MODE=real`; gunakan `mock` hanya untuk demo fixture yang diberi label di aplikasi. Atur `EXPO_PUBLIC_API_BASE_URL` dan `EXPO_PUBLIC_INTEGRATOR_BASE_URL` lokal; kedua URL wajib HTTPS pada build produksi.

Dari PowerShell, jalankan `cd mobile`, `npm install`, `npm run start`; verifikasi dengan `npm run typecheck`, `npm test`, `npx expo export --platform web` atau `npx expo export --platform android`. Rincian layar/komponen ada di [README mobile](mobile/README.md), endpoint agregat dan status per sumber ada di [kontrak API](docs/api-contract.md) dan [panduan Integrator](docs/visit-planning-local-ops.md).

Compose STB memiliki `core-service`, `gateway`, dan `tunnel`, masing-masing dengan batas CPU/memori dan restart policy. Nginx membatasi endpoint partner pada 60 request/menit/API key; integrator berjalan terpisah melalui `docker compose -f compose.integrator.yaml ...` di host di luar STB. Detail healthcheck, backup SQLite, domain, Registry, dan langkah manual tersedia di [docs/deployment-stb.md](docs/deployment-stb.md). File Compose hanya diverifikasi sintaksnya; STB dan tunnel belum dijalankan atau diubah.

Contoh dari PowerShell, setelah key disetel pada environment lokal:

```powershell
$headers = @{ 'X-API-Key' = $env:COURTSLOT_AERIVA_API_KEY }
Invoke-RestMethod -Headers $headers 'http://127.0.0.1:8000/api/public/facilities?city=Bandung&limit=1'
Invoke-RestMethod -Headers $headers 'http://127.0.0.1:8000/api/public/facilities/fac-bandung-lapangan'
Invoke-RestMethod -Headers $headers 'http://127.0.0.1:8000/api/public/facilities/fac-bandung-lapangan/availability?start=2026-12-05T07%3A00%3A00%2B07%3A00&end=2026-12-05T08%3A00%3A00%2B07%3A00'
```

## Tujuan dan batas produk

- **Pengguna:** warga, petugas fasilitas, admin dinas; peran operator mitra dan analis kota disiapkan dalam model, tetapi tidak harus memiliki seluruh tampilan pada demo awal.
- **Nilai inti:** satu sumber ketersediaan fasilitas, tanpa pemesanan ganda atau kapasitas berlebih, dengan kebijakan akses warga yang dapat ditelusuri.
- **Unit pesan:** bagian fasilitas yang dapat dipesan, misalnya satu lapangan atau area kursi baca. Satu fasilitas dapat memiliki beberapa unit.
- **Dua model pemesanan:** `EXCLUSIVE_SLOT` untuk satu pemesan per slot dan `CAPACITY_BASED` untuk beberapa pemesan sampai kapasitas terpenuhi.
- **Batas pilot:** satu Kota Pilot dengan data uji untuk beberapa instansi dan kategori fasilitas. Nilai instansi, fasilitas, lokasi, tarif, akun, dan kebijakan pada seed bukan data resmi.
- **Pembayaran:** hanya simulasi pencatatan status kanal resmi; tidak ada uang yang diproses oleh CourtSlot.
- **Rencana Kunjungan:** hanya AERIVA dan LocalLoop; informasi cuaca/acara bersifat saran, tidak mengubah booking.

Dalam skenario bisnis, pemerintah kota adalah pembayar layanan platform dan warga tidak dikenai biaya aplikasi. Tarif fasilitas ditetapkan instansi. Mode pembayaran hanya simulasi status: CourtSlot tidak menerima, menyimpan, atau memindahkan dana dan tidak mengambil komisi. Angka biaya dan margin dalam dokumen tugas adalah hipotesis, bukan harga tervalidasi.

## Model domain (DDD)

| Kategori | Subdomain / bounded context | Tanggung jawab |
| --- | --- | --- |
| Core | Reservasi dan Akses | Menghitung ketersediaan, menegakkan kapasitas dan kuota, serta mengubah status reservasi secara atomik. |
| Supporting | Katalog Fasilitas | Memiliki data instansi, fasilitas, unit pesan, jam operasional, kebijakan, dan tarif. |
| Supporting | Pemeliharaan dan Penutupan | Menerbitkan penutupan resmi yang memblokir slot dan memengaruhi reservasi terkait. |
| Supporting | Rencana Kunjungan | Menggabungkan slot CourtSlot, assessment/rekomendasi AERIVA, dan acara LocalLoop; read-only dan berada di luar STB. |
| Supporting | Pelaporan | Mengolah riwayat pemanfaatan tanpa mengambil alih keputusan reservasi. |
| Generic | Identitas, notifikasi, audit | Mengelola peran, menyampaikan perubahan status, dan menyimpan jejak perubahan. |

**Batas kewenangan:** hanya konteks Reservasi dan Akses yang boleh memutuskan apakah pemesanan sah. Katalog memiliki definisi unit dan kebijakan; Penutupan mengumumkan keputusan instansi; Rencana Kunjungan hanya membaca dan memberi peringatan. Informasi lingkungan AERIVA atau acara LocalLoop tidak membatalkan reservasi otomatis. Bounded context adalah batas model, bukan keharusan membuat satu microservice per konteks: modul-modul internal dapat berada dalam satu Core API di STB.

Istilah utama: `Facility` (lokasi publik), `BookableUnit` (bagian yang dipesan), `TimeSlot` (rentang waktu pada unit), `Reservation` (hak pakai pemesan), `FacilityClosure` (penutupan resmi), dan `BookerStanding` (kuota serta catatan ketidakhadiran).

### Aturan yang harus dijaga

1. Satu slot `EXCLUSIVE_SLOT` tidak boleh mempunyai lebih dari satu reservasi aktif; jumlah peserta aktif pada sesi `CAPACITY_BASED` tidak boleh melampaui kapasitas.
2. Reservasi hanya dibuat dalam jam operasional, jendela pemesanan, dan kuota pengguna yang ditetapkan kebijakan unit. Pesanan yang dicatat petugas tetap memakai pemeriksaan yang sama.
3. Pemindahan jadwal memeriksa slot tujuan dalam transaksi yang sama; jika gagal, reservasi lama tetap berlaku.
4. Penutupan resmi memblokir slot dan membatalkan reservasi terdampak dengan alasan yang tercatat. Informasi lingkungan dan kegiatan publik tidak mengubah status reservasi.
5. Perubahan status dan koreksi kehadiran dicatat bersama aktor, waktu, dan alasan. API baca untuk kelompok lain tidak membocorkan identitas pemesan.

Parameter awal rancangan, seperti jendela H-14, kuota dua reservasi per kategori per pekan, dan tenggang check-in 15 menit, adalah *default* yang dapat dikonfigurasi per unit. Jangan mengunci angka tersebut dalam logika aplikasi.

## Arsitektur yang direncanakan

```mermaid
flowchart LR
    Mobile["Aplikasi mobile\nReact Native / Expo"] --> Gateway["HTTPS gateway"]
    Gateway --> Core["CourtSlot Core API\nFastAPI di STB"]
    Core --> DB["SQLite\nvolume persisten"]
    Mobile --> Visit["Rencana Kunjungan\ndi luar STB"]
    Visit --> Core
    Visit --> Partners["AERIVA + LocalLoop"]
```

- **Core API:** satu service FastAPI dalam Docker di STB. Modul internal mengikuti bounded context; transaksi database menjaga konflik slot dan kapasitas saat ada permintaan bersamaan.
- **Data:** SQLite dengan volume persisten untuk pilot. Kelayakan image Docker, memori STB, dan ketahanan data setelah kontainer dibuat ulang perlu diuji sebelum memilih konfigurasi final. Jika skala atau pola tulis meningkat, evaluasi PostgreSQL.
- **Akses:** gateway Nginx dan Cloudflare Tunnel adalah usulan untuk HTTPS publik; konfigurasi, domain, dan kontrol akses belum ditetapkan di baseline ini. Jangan menaruh kredensial, token tunnel, atau data warga asli di repo.
- **Mobile:** React Native dan Expo dengan tampilan berdasarkan peran. Aplikasi memanggil Core API untuk katalog dan reservasi.
- **Integrasi:** Rencana Kunjungan berada di luar STB; memakai API baca CourtSlot, AERIVA, dan LocalLoop. Integrator tidak menerima JWT/identitas dan tidak memiliki operasi booking. Kegagalan sumber ditampilkan per sumber dan tidak menghalangi pemesanan Core.

Untuk Tugas 2, tiga path dan bentuk respons endpoint partner sudah ditetapkan dalam kontrak AERIVA. Endpoint internal untuk aplikasi mobile dirancang terpisah. Pemilik data reservasi tetap CourtSlot.

## Urutan kerja

1. Sepakati skenario demo, data uji, peran yang benar-benar diimplementasikan, serta prioritas aturan domain dari rancangan tugas.
2. Tetapkan kontrak API dan model data untuk fasilitas, unit, slot, reservasi, dan penutupan. Putuskan perilaku ketika dua permintaan masuk bersamaan.
3. Bangun Core API dan uji aturan konflik slot, kapasitas, kuota, pemindahan, serta penutupan. Pastikan data tetap ada sesudah kontainer dibuat ulang.
4. Bangun alur mobile warga dan tampilan petugas/admin yang diperlukan untuk demo.
5. Integrasikan Rencana Kunjungan hanya dengan kontrak AERIVA dan LocalLoop yang ditemukan; jika kontrak/URL real tidak terkonfirmasi, gunakan mock berlabel dan laporkan kekurangannya.
6. Uji end-to-end melalui HTTPS di STB: warga memesan, permintaan bentrok ditolak, petugas check-in, admin menutup unit, dan reservasi terdampak berubah sesuai aturan.

Desain: [Figma Y2K](https://www.figma.com/design/0BHK9h77LUCvGAzNkvDngJ/Y2K?node-id=0-1). Acuan domain dan model bisnis: *Perancangan Layanan Inti CourtSlot untuk Reservasi Fasilitas Publik Kota Berbasis Domain-Driven Design* (dokumen tugas kelompok). Detail visual Figma perlu dicocokkan kembali sebelum implementasi layar.
