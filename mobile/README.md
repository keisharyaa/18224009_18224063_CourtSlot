# CourtSlot Mobile

Aplikasi Expo/React Native untuk warga: daftar/masuk, jelajah fasilitas, kalender/slot, reservasi, simulasi pembayaran, daftar reservasi, dan Rencana Kunjungan. Pembayaran adalah sandbox; tidak ada transaksi uang. Informasi AERIVA dan LocalLoop berasal dari Integrator, bukan keputusan ketersediaan Core.

## URL release dan build APK

Profil `release-apk` pada [eas.json](eas.json) mengirim variabel berikut ke bundler EAS:

```text
EXPO_PUBLIC_API_URL=https://courtslot.stei.fun
EXPO_PUBLIC_INTEGRATOR_URL=https://courtslot.stei.fun/api/integrator
EXPO_PUBLIC_USE_MOCK=false
```

Core menggunakan `/api/v1/...` dan `/api/health`. Integrator menggunakan `/api/integrator/api/v1/home`, `/api/integrator/api/v1/visit-plan`, dan `/api/integrator/api/health`. Base URL Integrator boleh 404. `EXPO_PUBLIC_*` adalah nilai publik yang terlihat di APK; **jangan masukkan API key, token tunnel, atau signing secret**. `mobile/.env.example` memakai localhost hanya untuk pengembangan; jangan mengandalkannya untuk release. Jika variabel build tidak terisi, source memiliki fallback localhost, sehingga profil `release-apk` wajib dipilih.

Dari root repository pada PowerShell:

```powershell
Set-Location .\mobile
npm.cmd ci
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test:coverage
npx.cmd eas-cli@latest build --platform android --profile release-apk
```

Perintah terakhir membuat APK internal yang dapat dipasang langsung. Akun Expo pemilik proyek adalah `keisharyaa`, projectId `3446b251-a3e0-40d8-ba9e-450ec1ee2657`; Android package tetap `id.go.kota.courtslot.dev`, versi aplikasi `1.0.0`. Pastikan login ke akun/organisasi Expo yang berhak dan periksa kredensial signing sebelum build. Build yang dilaporkan pemilik berhasil: `31b3c1b5-79ec-459c-a563-0e9c06f381a8`. Unduh APK dari halaman build EAS resmi dan pasang di perangkat uji; jangan menganggap build baru memiliki identitas/hasil yang sama tanpa pemeriksaan.

Untuk Expo Web lokal, salin `.env.example` menjadi `.env`, isi URL yang dapat dijangkau browser, lalu `npm.cmd run web`. `.env` diabaikan Git. Login dan booking memakai Core nyata bila `EXPO_PUBLIC_USE_MOCK=false`; mode mock hanya untuk fixture berlabel. Tes web yang dilaporkan pemilik telah mencakup HTTPS Core dan Integrator; bukti screenshot/log perlu disimpan terpisah.

## Layar dan batas

Alur warga: login atau register → fasilitas → pilih unit dan slot → booking → pembayaran sandbox bila diperlukan → reservasi saya → batal atau lihat Rencana Kunjungan. Status mitra dapat berbeda per sumber dan tidak memblokir booking Core. Akun demo untuk laporan: **[isi akun fiktif yang benar-benar disiapkan, tanpa password di Git]**. Fitur admin/petugas, check-in resmi, dan pembayaran nyata belum menjadi alur aplikasi ini.