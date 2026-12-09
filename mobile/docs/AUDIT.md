# CourtSlot Mobile: audit desain dan catatan integrasi

## 1. Audit layar

| Layar | Di Figma | Rute Expo Router | Sumber data |
|---|---|---|---|
| Login | Ada (HiFi 01, Pink 01) | `app/(auth)/login.tsx` | `POST /auth/login` |
| Daftar + validasi | Ada (HiFi 02, Pink 02) | `app/(auth)/register.tsx` | `POST /auth/register` |
| Beranda hub | Sebagian (Pink 03, tanpa AERIVA/LocalLoop) | `app/(tabs)/index.tsx` [DESAIN BARU] | Integrator `GET /api/v1/home`; Core `GET /api/v1/facilities`, `GET /api/v1/reservations/me` |
| Jelajah + cari + filter | Ada (HiFi 03, Pink 04) | `app/(tabs)/jelajah.tsx` | Core `GET /api/v1/facilities`; pencarian/filter diterapkan di mobile |
| Detail fasilitas + slot (eksklusif) | Ada (HiFi 04, Pink 05/06) | `app/facility/[id].tsx` | Core `GET /api/v1/facilities/{facility_id}`, `GET /api/v1/units/{unit_id}/slots?date=` |
| Detail + sesi (kapasitas) | Ada (HiFi 05, Pink 07) | `app/facility/[id].tsx` (mode kapasitas) | sama |
| Konfirmasi (Buat Reservasi) | Ada (HiFi 06, Pink 08) | `app/reservation/confirm.tsx` | Core `POST /api/v1/reservations` |
| Reservasi Saya (Mendatang/Riwayat) | Ada (HiFi 07, 10; Pink 09) | `app/(tabs)/reservasi.tsx` | Core `GET /api/v1/reservations/me` |
| Detail reservasi + QR | Detail ada; QR dinonaktifkan sementara | `app/reservation/[id].tsx` | Filter dari Core `GET /api/v1/reservations/me`; Core belum mengeluarkan token check-in |
| Sheet pembatalan | Ada (HiFi 09, Pink 11) | sheet di `app/reservation/[id].tsx` | Core `POST /api/v1/reservations/{reservation_id}/cancel` |
| Profil + status kuota | Ada (HiFi 11, Pink 13) | `app/(tabs)/profil.tsx` | Core `GET /api/v1/me/quota`; strike/no-show tidak ditampilkan karena belum tersedia di kontrak |
| Dialog keluar | Ada (HiFi 12) | `ConfirmDialog` di profil | — |
| Konflik slot | Ada (HiFi 13, Pink 14) | `ConfirmDialog` di konfirmasi | `409` dari `POST /reservations` |
| Reservasi kosong | Ada (HiFi 14, Pink 15) | `EmptyState` | — |
| Gagal terhubung | Ada (HiFi 15) | `ErrorState` | — |
| Memuat | Ada (HiFi 16) | `Skeleton` / `SkeletonList` | — |
| Rencana Kunjungan | Ada (Pink 12 saja) | `app/reservation/plan/[id].tsx` | Integrator `GET /api/v1/visit-plan` (reservasi dibaca dari Core `/reservations/me`) |
| Status layanan | Ada (Pink 16 saja) | `app/status.tsx` | Core `GET /api/health` |
| Prakiraan Lingkungan (AERIVA) | **Tidak ada** | `app/environment.tsx` [DESAIN BARU] | Integrator `GET /api/v1/home` atau `/api/v1/visit-plan` |
| Daftar Acara (LocalLoop) | **Tidak ada** | `app/events/index.tsx` [DESAIN BARU] | Integrator `GET /api/v1/events` |
| Detail Acara | **Tidak ada** | `app/events/[id].tsx` [DESAIN BARU] | Integrator `GET /api/v1/events/{event_id}` |
| Pembayaran Simulasi | **Tidak ada** | `app/reservation/payment/[id].tsx` [DESAIN BARU] | Core `GET /api/v1/reservations/{reservation_id}/payment`, `POST /api/v1/payments/{payment_id}/confirm` |
| Toast | Ada (HiFi 10, kapsul navy) | `Toast` | — |
| Petugas: Kalender, Form Pesanan | Ada (Pink 17, 18) | **Tidak dibuat** | butuh endpoint petugas |
| Admin: Penutupan Resmi | Ada (Pink 19) | **Tidak dibuat** | butuh endpoint admin |

## 2. Design tokens (disampel dari tangkapan HiFi v2)

| Token | Nilai | Dipakai untuk |
|---|---|---|
| background | `#FEF5F0` | latar layar |
| brand (periwinkle) | `#7B9BCC` | header, maskot beruang |
| secondary (navy) | `#54618E` | tab bar, chip/tanggal aktif, toast, tombol "Coba Lagi" |
| primary (butter) | `#F0DF97` | CTA utama, slot dipilih, lingkaran tab aktif |
| text | `#16161A` | teks utama, border tombol sekunder |
| textSecondary / muted | `#605A5C` / `#736E6A` | subjudul, meta |
| surfaceMuted (pasir) | `#F0E8DD` | slot terisi, badge netral, skeleton |
| success bg/ink | `#E1F2E8` / `#496453` | "Ada slot", "Terkonfirmasi", "Bebas sanksi" |
| warning bg/ink | `#FBEEC2` / `#645F1F` | "Hampir penuh", "Kapasitas" terpilih |
| danger | `#B85043` | "Ya, Batalkan" |
| danger input bg | `#F7E5E3` | field error |
| deko kuning / biru | `#F5EABD` / `#CDDEF2` | blob login, label tab nonaktif |

Radius: input/tombol 14, kartu 18, sheet/header/dialog 24, chip pill. Spacing skala 4pt, padding layar 16.
Tipografi: Lexend (judul/label/tombol) + Lato (isi). Ikon: Feather (`@expo/vector-icons`), garis 2px.

## 3. Asumsi (cek ke Figma/backend)

**Visual**
- Font asli tidak terbaca di mode view-only. Lexend + Lato dipilih karena paling mirip.
- Warna disampel dari screenshot (selisih ±2 per kanal). Border error, border sukses, dan warna Caution (oranye) diperkirakan.
- Maskot (beruang, matahari, thumbnail fasilitas) digambar ulang sebagai SVG. Ganti dengan ekspor SVG asli bila ada.
- HiFi v2 hanya punya 3 tab (Jelajah/Reservasi/Profil). Tab Beranda ditambahkan sesuai set Pink dan struktur proyek.
- Bayangan dibuat sangat lembut karena desain terlihat flat.
- Node `30-922` di link tidak bisa dipastikan menunjuk set yang mana. HiFi v2 dianggap final karena nama file "Y2K" dan label "v2".

**Kontrak API yang diterapkan**
- Autentikasi warga mengimplementasikan register/login email-password, penyimpanan JWT dan profil di SecureStore selama sesi aktif, bearer token pada endpoint terlindungi, serta logout otomatis saat Core mengembalikan 401. Sesuai pilihan UX, token/profil dibersihkan saat cold start sehingga aplikasi meminta login lagi setiap kali dibuka.
- Kesesuaian DDD Identitas dan Akses masih parsial: token Core hanya membawa `sub` dan `exp`; role/scope instansi, akun petugas/admin, verifikasi akun, dan reset password belum tersedia.
- Core base URL berakhir di `/api/v1` setelah dinormalisasi. Login/register memakai kontrak Core; daftar fasilitas dan slot publik tidak memerlukan JWT, sedangkan reservasi, kuota, pembatalan, dan pembayaran memakai autentikasi warga.
- `POST /api/v1/reservations` hanya mengirim `{unit_id, start, slot_count, party_size}`. Konflik slot ditangani sebagai `409`; batas kapasitas, biaya, status, dan kuota ditentukan Core, bukan dihitung sebagai otoritas di mobile.
- Detail reservasi diambil dengan memfilter `GET /api/v1/reservations/me`, karena Core belum menyediakan `GET /reservations/{id}`. Respons booking dan daftar kini menyertakan `facility_id` serta `unit_name` agar rencana kunjungan memperoleh konteks fasilitas.
- Pembayaran: `GET /api/v1/reservations/{id}/payment`, lalu `POST /api/v1/payments/{payment_id}/confirm` tanpa body atau header idempotency dari klien. Konfirmasi dilakukan oleh Core; kode referensi tidak divalidasi lokal.
- Kuota profil memakai `GET /api/v1/me/quota`. Rencana kunjungan memakai Integrator `GET /api/v1/visit-plan`, bukan endpoint Core per reservasi.
- Integrator: `GET /api/v1/home`, `/api/v1/events`, `/api/v1/events/{event_id}`, dan `/api/v1/visit-plan`. Status upstream dan mode `real|mock` dipetakan ke `SourceEnvelope` (`src/services/types.ts`). Rencana Kunjungan menampilkan AERIVA dan acara LocalLoop; cuaca per jam dan status akses fasilitas tidak termasuk kontrak.
- Filter pencarian/jenis fasilitas lokal karena Core tidak menyediakan parameter tersebut. Filter tanggal/kategori acara diteruskan hanya bila didukung kontrak LocalLoop.
- Rencana Kunjungan mengirim `facility_id` dan `unit_id` beserta rentang reservasi. Integrator mengambil koordinat lokasi fasilitas CourtSlot untuk AERIVA jika tersedia; jika tidak, status lokasi-required ditampilkan alih-alih menebak koordinat.
- Tidak ada endpoint "Pindah Jadwal" dan "Lupa password", jadi tombolnya diganti tautan/toast informasi.

## 4. Catatan integrasi

- `EXPO_PUBLIC_USE_MOCK=true` menjalankan semua layar dengan fixture (`src/services/mock`). Login mock: `budi@contoh.test` / `rahasia123` (sudah terisi otomatis).
- Uji state lewat `EXPO_PUBLIC_MOCK_SCENARIO`: `aeriva_error`, `aeriva_not_covered`, `localloop_error`, `localloop_empty`, `offline`, `slot_conflict`.
- Mobile hanya memanggil Core API (`EXPO_PUBLIC_API_URL`) dan Integrator (`EXPO_PUBLIC_INTEGRATOR_URL`). Keduanya default ke `http://127.0.0.1:8000` dan `http://127.0.0.1:8100`; Android emulator biasanya memerlukan `10.0.2.2`. Tidak ada API key pihak ketiga di app.
- Endpoint publik `/api/public/facilities…` tidak dipakai dan tidak diubah.
- JWT dan profil disimpan sementara di SecureStore (`src/services/token.ts`); sesi selalu dihapus saat aplikasi dibuka ulang. Respons 401 otomatis mengakhiri sesi.
- Semua aksi kirim (login, daftar, reservasi, batal, bayar) dikunci `inFlight` + tombol loading, jadi tidak bisa double-submit.
