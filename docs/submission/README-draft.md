# Bahan README.pdf Tugas 2 — draft pengumpulan

Dokumen ini bahan untuk PDF final, bukan bukti yang belum dilampirkan. Ukuran PDF akhir harus mengikuti ketentuan formulir (periksa kembali batas unggah).

## Identitas dan arsitektur

CourtSlot adalah aplikasi reservasi fasilitas publik dengan Core FastAPI + SQLite persisten dan gateway/tunnel pada STB Armbian. Integrator FastAPI mode real berjalan dalam Docker laptop Windows, membaca CourtSlot, AERIVA, dan LocalLoop melalui API key server-side. Gateway STB meneruskan `/api/integrator/` ke laptop lewat Tailscale port 18100. APK Expo/React Native mengakses kedua layanan melalui HTTPS `courtslot.stei.fun`. Laptop/Docker/Tailscale harus aktif untuk Rencana Kunjungan. Booking tetap ke Core, tidak melalui Integrator. Pembayaran hanya sandbox, bukan transaksi uang.

## Endpoint dan akses

- Core: `https://courtslot.stei.fun`; `/api/health`, `/api/docs`, `/api/openapi.json`. Register/login, katalog, slot, reservasi, pembayaran sandbox, dan reservasi milik sendiri dirinci di `docs/api-contract.md` serta `docs/mobile-api-draft.md`.
- Partner CourtSlot: `GET /api/public/facilities`, detail `{facility_id}`, dan availability `{facility_id}/availability`; `X-API-Key` berbeda untuk AERIVA, LocalLoop, dan Integrator. Key diberikan privat, tidak dicetak dalam PDF.
- Integrator publik: `https://courtslot.stei.fun/api/integrator`; health `/api/integrator/api/health`, home `/api/integrator/api/v1/home`, visit-plan `/api/integrator/api/v1/visit-plan`. Base URL boleh 404.
- APK: build EAS `31b3c1b5-79ec-459c-a563-0e9c06f381a8` dilaporkan berhasil. Profil `mobile/eas.json` mengunci dua URL HTTPS dan `EXPO_PUBLIC_USE_MOCK=false`; APK tidak menyimpan API key partner.

Contoh request tanpa secret:

```sh
curl -fsS https://courtslot.stei.fun/api/health
curl -fsS https://courtslot.stei.fun/api/integrator/api/health
curl -H 'X-API-Key: <KEY_DARI_PENGELOLA>' 'https://courtslot.stei.fun/api/public/facilities?city=Bandung&limit=1'
```

## Kerangka layar dan navigasi

Masuk/daftar → beranda → jelajah fasilitas → detail, kalender, dan slot → booking → pembayaran sandbox bila diperlukan → reservasi saya → Rencana Kunjungan. Tampilkan status sumber AERIVA dan LocalLoop secara terpisah. Sertakan contoh gagal login, slot penuh, dan sumber mitra gagal. Akun demo: **[isi akun fiktif yang benar-benar dibuat; jangan sertakan password nyata di repo/PDF publik]**.

## Bukti yang perlu dilampirkan

- [ ] Screenshot HP dan emulator dari build EAS di atas, termasuk login, fasilitas, booking, reservasi, dan Rencana Kunjungan; pemilik melaporkan pengujian berhasil, tetapi screenshot belum disimpan di dokumen ini.
- [ ] Hasil tes backend, Integrator, mobile, coverage, dan CI untuk commit yang sama dengan kandidat pengumpulan; jangan memakai angka lama tanpa rerun.
- [ ] Bukti Core STB dan Integrator HTTPS: health, OpenAPI, status sumber real, serta versi image/commit bila tersedia. Pemilik melaporkan schema v5, `quick_check=ok`, dan 12 reservasi tetap utuh; lampirkan log/screenshot yang disanitasi.
- [ ] Entri API Registry dan kesepakatan README dengan AERIVA/LocalLoop.
- [ ] Akun demo non-pribadi, instruksi akses, URL repository final, dan URL APK resmi.
- [ ] VM cadangan dan uji rollback jika menjadi syarat UAS; statusnya belum dikonfirmasi.
- [ ] Video demo gabungan dan PDF final; keduanya belum dikonfirmasi.
- [ ] Cocokkan rubrik pengujian yang menyebut Jest: repo mobile memakai Vitest. Jelaskan ekuivalensi atau tambah Jest hanya bila dosen memang mewajibkan alat spesifik.