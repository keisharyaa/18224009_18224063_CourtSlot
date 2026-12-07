# API internal mobile CourtSlot — kontrak Tahap 3

Base URL adalah konfigurasi aplikasi, misalnya `http://10.0.2.2:8000` pada emulator Android yang menjangkau backend lokal. Hostname HTTPS produksi belum aktif. Semua waktu ISO 8601 dengan offset; slot ditampilkan dalam `Asia/Jakarta`. Jangan memasang `X-API-Key` partner pada mobile. Endpoint katalog dan slot dapat dibaca tanpa login; operasi reservasi memakai `Authorization: Bearer <access_token>`.

| Layar/alur | Request | Respons sukses |
| --- | --- | --- |
| Registrasi | `POST /api/v1/auth/register` `{"name":"Warga Demo","email":"warga@example.test","password":"password-demo-123"}` | HTTP 201 `{"id":"usr-<uuid>","name":"Warga Demo","email":"warga@example.test"}` |
| Login | `POST /api/v1/auth/login` `{"email":"warga@example.test","password":"password-demo-123"}` | `{"access_token":"<token>","token_type":"bearer","expires_in":3600}` |
| Daftar fasilitas | `GET /api/v1/facilities` | `{"items":[{"id":"fac-bandung-lapangan","name":"Lapangan Basket Cempaka","type":"sports_field","address":"Jl. Cempaka No. 10, Bandung","location":{"lat":-6.9175,"lon":107.6191},"status":"open","detail_url":null,"updated_at":"<waktu-berzona>"},...]}` |
| Detail fasilitas | `GET /api/v1/facilities/fac-bandung-lapangan` | Objek fasilitas seperti daftar, ditambah `"units":[{"id":"unit-bandung-lapangan-1","name":"Lapangan basket 1","slot_minutes":60,"booking_model":"EXCLUSIVE_SLOT","capacity":1}]` |
| Kalender unit | `GET /api/v1/units/{unit_id}/calendar?month=YYYY-MM` | `{"unit_id":"...","month":"...","days":[{"date":"...","status":"available|limited|full|closed|out_of_window","available_slots":0,"total_slots":0,"reason":null}]}` |
| Slot unit | `GET /api/v1/units/{unit_id}/slots?date=YYYY-MM-DD` | Tiap item mempertahankan `start`, `end`, `status`; additive `remaining_capacity`, `bookable`, `reason`, `price_amount`, `fee_basis`. |
| Pesan | `POST /api/v1/reservations` `{"unit_id":"...","start":"<ISO berzona>","slot_count":2,"party_size":1}` | HTTP 201 menyertakan `start`, `end`, `status`, `slot_count`, `party_size`, `total_fee`; reservasi gratis `CONFIRMED`, reservasi berbayar `PENDING_PAYMENT` beserta ringkasan payment sandbox. |
| Kuota | `GET /api/v1/me/quota` | Pemakaian, batas, dan sisa per `OLAHRAGA`, `TAMAN_GEDUNG`, `RUANG_BACA`. |
| Reservasi saya | `GET /api/v1/reservations/me` | `{"items":[{"id":"res-<uuid>","unit_id":"unit-bandung-lapangan-1","facility_name":"Lapangan Basket Cempaka","start":"2026-12-05T07:00:00+07:00","end":"2026-12-05T08:00:00+07:00","status":"CONFIRMED"},...]}` |
| Pembayaran | `GET /api/v1/reservations/{reservation_id}/payment`; `POST /api/v1/payments/{payment_id}/confirm` | Status, tarif, kode simulasi, expiry; konfirmasi hanya mencatat `PAID` dalam sandbox. UI menampilkan “Mode simulasi, tidak ada uang yang diproses”. |
| Batal | `POST /api/v1/reservations/{reservation_id}/cancel` | `{"id":"res-<uuid>","status":"CANCELLED_BY_USER","refund_required":false}`; bila sudah PAID hanya menandai kebutuhan pengembalian di luar aplikasi. |

Urutan layar: login/register → daftar fasilitas → detail dan unit → pilih tanggal dan slot → konfirmasi booking → reservasi saya → batalkan bila perlu. Saat booking berhasil, minta ulang slot; respons slot sebelumnya hanya snapshot. Slot berstatus `full` atau `closed` tidak dapat dipesan. Daftar kosong tetap `{"items":[]}`.

Error domain berbentuk `{"error":{"code":"SLOT_UNAVAILABLE","message":"Slot sudah tidak tersedia."}}`. HTTP 400 `INVALID_REQUEST` menandakan waktu/input salah; 401 `INVALID_CREDENTIALS` atau `UNAUTHORIZED` meminta login ulang bila token invalid; 404 `NOT_FOUND` juga dipakai untuk reservasi milik orang lain; 409 `EMAIL_IN_USE`, `SLOT_UNAVAILABLE`, atau `CANNOT_CANCEL` perlu pesan dan refresh; validasi field FastAPI memakai 422 dengan `detail`; 503 `SOURCE_UNAVAILABLE` berarti konfigurasi autentikasi belum siap.

Data demo seed memakai banyak fasilitas Bandung-area, slot 60 menit, jadwal mingguan, hari libur/penutupan relatif, dan satu sesi kapasitas penuh pada tanggal relatif. Akun uji warga: `warga-kapasitas@example.test` / `Demo-CourtSlot-2026!`; data tersebut hanya untuk lokal dan tidak boleh dipakai di deployment publik. Role petugas/admin/operator/analis belum tersedia.

Perubahan shape/path setelah checkpoint ini harus dicatat di dokumen ini dan dikomunikasikan kepada Yumna sebelum mobile diintegrasikan.

## Addendum implementasi lokal SQLite v4–v5

- `GET /api/v1/facilities/{facility_id}` menyertakan metadata fasilitas/unit untuk detail UI. Endpoint partner tetap memakai serializer terpisah sehingga shape publik tidak berubah.
- `GET /api/v1/units/{unit_id}/calendar?month=YYYY-MM` menghasilkan status per hari, ketersediaan, dan alasan. `GET /api/v1/units/{unit_id}/slots?date=...` tetap mempertahankan status lama dan menambah sisa kapasitas, `bookable`, alasan, dan tarif unit.
- `POST /api/v1/reservations/{reservation_id}/reschedule` menerima `unit_id`, `start`, `slot_count`, dan `party_size`; hanya unit yang sama dan hanya sebelum mulai. Perubahan item terjadi atomik, dengan limit berdasarkan policy; kegagalan menjaga reservasi lama.
- `POST /api/v1/reservations` menerima satu slot (bentuk lama) atau beberapa slot berurutan serta `party_size`. Slot capacity-based memakai jumlah peserta aktif; item eksklusif dijaga `one_exclusive_item_per_slot` dan transaksi `BEGIN IMMEDIATE`.
- Metadata katalog, policy default yang dapat diubah, hari libur, dan penutupan terjadwal tersimpan pada schema v4. Schema v5 menambah status pembayaran sandbox, tabel payment, `payment_hold_minutes`, dan kolom tarif/refund pada reservasi. Hold expiry bersifat idempoten dan melepas slot. API admin untuk mengubah policy/penutupan belum tersedia. `GET /api/v1/me/quota` mengembalikan pemakaian kuota per kategori.
- Rencana Kunjungan bukan endpoint Core: lihat [kontrak Integrator dan operasi lokal](visit-planning-local-ops.md). Mobile mengirim permintaan informasi ke Integrator tanpa API key; booking memakai endpoint Core dan bearer warga yang sudah ada.
