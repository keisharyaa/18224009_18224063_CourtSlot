# Keputusan kontrak CourtSlot

## Pembaruan hostname dan arah key (9 Desember 2026)

- Pemilik CourtSlot mengonfirmasi AERIVA terbaru pada `https://apayapapaya.stei.site`; LocalLoop tetap `https://localloop.stei.fun`. Path endpoint tidak berubah. Uji lokal dengan key konsumen mendapat HTTP 200 dari assessment, recommendations, dan katalog acara; ini belum membuktikan deployment VM/STB.
- Key yang diberikan AERIVA dan LocalLoop kepada CourtSlot digunakan **keluar** dari Integrator sebagai `AERIVA_API_KEY` dan `LOCALLOOP_API_KEY`. Variabel Core `COURTSLOT_AERIVA_API_KEY` dan `COURTSLOT_LOCALLOOP_API_KEY` adalah key **masuk** yang CourtSlot terbitkan untuk mitra; nilainya tidak boleh diisi dengan key konsumen tadi.
- `COURTSLOT_PARTNER_API_KEY` adalah key masuk khusus Integrator dan harus sama pada proses Core dan Integrator. Semua nilai rahasia tetap di environment host, bukan repo atau mobile. Rotasi key diperlukan jika pernah dibagikan melalui kanal yang tidak privat sebelum staging.

Dokumen `AERIVA_Rancangan_API_Integrasi_Tugas2.md` versi 1.0.0 adalah kontrak partner yang ditemukan di repo (22 November 2026). Bagian LocalLoop pada dokumen yang sama mendefinisikan katalog acara; kontrak LocalLoop terpisah/lebih baru **tidak ditemukan**. URL pada dokumen adalah target rancangan, bukan bukti layanan aktif. Implementasi real tidak boleh diklaim berhasil tanpa pengujian dengan kredensial resmi.

- Data demo bersifat fiktif, berlokasi di Kota Pilot Bandung, timezone `Asia/Jakarta`; koordinat fasilitas hanya perkiraan untuk demonstrasi AERIVA.
- ID seed stabil, operasi seed harus idempotent dan tidak boleh menimpa perubahan operator maupun data lokal lama.
- Migrasi memakai `PRAGMA user_version`, harus mempertahankan seluruh tabel/baris dan diuji dari salinan database versi lama.
- `facility.type` pada kontrak v1.0.0 dicontohkan sebagai `park`, `sports_field`, dan `library`; dokumen tidak menyatakannya enum tertutup. Sambil menunggu konfirmasi pemilik, nilai API publik dibatasi pada pemetaan yang sudah dicontohkan. Kategori internal yang lebih kaya dipetakan ke `park`, `sports_field`, atau `library`; keputusan ini menjaga kompatibilitas dan dicatat di bawah.

## Tahap 2: API partner

- `docs/api_catalog.json` adalah daftar kesepakatan antarkelompok: CourtSlot mencantumkan daftar fasilitas dan availability. Dokumen MD AERIVA v1.0.0 juga meminta detail fasilitas. Detail ditambahkan sebagai endpoint ketiga tanpa mengubah dua path JSON. Nama placeholder `{id}` pada JSON dan `{facility_id}` pada MD merujuk segmen URL yang sama.
- `draft_not_verified` dan `proposed` menyatakan status URL/implementasi, bukan izin mengganti path. `https://courtslot.stei.fun` adalah target operasional dan tidak di-hardcode di backend.
- Semua tiga endpoint mengharuskan `X-API-Key`; dua key AERIVA/LocalLoop berbeda wajib, dan `COURTSLOT_PARTNER_API_KEY` opsional dipakai Integrator dengan key khusus yang dapat dicabut melalui environment. Jika dua key mitra utama kosong atau sama, API partner mengembalikan 503. Health dan docs tetap terbuka. Aplikasi membatasi 60 permintaan per menit per key per proses dan gateway Nginx memberi rate limit ingress yang sama; deployment multi-worker tetap perlu memantau konsistensi limit.
- Filter `city` dan `type` adalah kecocokan penuh tanpa membedakan kapital. Koordinat harus dikirim berpasangan; `radius_km` positif hanya boleh bersama keduanya. Tanpa radius, koordinat memilih fasilitas yang memiliki lokasi. Jarak radius dihitung dengan Haversine. Hasil diurutkan menurut ID naik.
- Cursor adalah base64url dari ID terakhir pada halaman. Filter sebaiknya dipertahankan konsumen pada halaman berikutnya. Cursor invalid menghasilkan 400. `limit` default 20 dan valid 1–100.
- `detail_url` bernilai null sampai URL aplikasi tersedia. Fasilitas `closed` tetap terlihat pada katalog/detail. `updated_at` berasal dari baris fasilitas yang tersimpan. Availability menggunakan waktu pembaruan fasilitas yang sama; pada tahap 3 perubahan reservasi perlu memperbarui timestamp yang relevan.
- Availability membangkitkan slot penuh 60 menit dari jam operasional unit dalam timezone unit. Hanya slot yang sepenuhnya masuk `[start,end)` dikirim. Rentang maksimum 31 hari untuk membatasi respons. Perbandingan memakai UTC, respons slot memakai offset lokal unit. Tidak ada batas tanggal masa lalu pada API baca.
- Unit eksklusif terbuka menghasilkan `available`/1, slot dengan reservasi aktif menghasilkan `full`/0, fasilitas berstatus `closed` menghasilkan `closed`/0. Bentuk error partner selalu `{"error":{"code":"...","message":"..."}}`; input invalid memakai HTTP 400, termasuk validasi yang biasanya dikembalikan FastAPI sebagai 422.

## Tahap 3: reservasi warga

- Skema SQLite v2 menambah `users` dan `reservations` melalui migrasi dari v1. Migrasi v3 mengganti batasan unit untuk mendukung kapasitas dan menghapus unique index lama. Skema v4 menambah unique partial index `one_exclusive_item_per_slot` pada `reservation_items.exclusive_slot_key`; unit `CAPACITY_BASED` menggunakan key `NULL`. Pengamanan ini melengkapi `BEGIN IMMEDIATE` untuk R01.
- Password memakai PBKDF2-HMAC-SHA256 dengan salt acak dan 600.000 iterasi. Token bearer bertanda tangan HS256 berlaku satu jam; `COURTSLOT_TOKEN_SECRET` wajib minimal 32 karakter dan hanya di environment. Tidak ada akun demo yang di-seed.
- Booking hanya pada slot 60 menit dari jam buka unit, waktu mulai di masa depan, dengan offset eksplisit. Jam operasional seed berlaku setiap hari; hari libur, jendela H-14, kuota, dan sanksi belum diterapkan. Pembatalan pemilik sebelum mulai membebaskan slot; pembatalan ulang/selepas mulai ditolak.
- API baca partner mempertahankan shape dan path. `updated_at` fasilitas diperbarui setiap booking/pembatalan. Rincian user dan reservasi tidak masuk ke respons partner.
- API internal `/api/v1` dibekukan dalam `docs/mobile-api-draft.md` untuk Yumna. Perubahan kontrak berikutnya harus diberitahukan sebelum mobile diintegrasikan.

## Addendum implementasi lokal schema v3–v4

- Migrasi v3 membangun ulang `bookable_units` tanpa menghapus facility/user/reservation dan mendukung kapasitas lebih dari satu. Migrasi v4 mempertahankan baris lama, mengisi satu `ReservationItem` untuk setiap reservasi lama, dan memulihkan index eksklusif selektif.
- Seed v3 menambahkan unit baca bersama demo (capacity 8) dengan ID baru dan tidak mengubah baris seed lama. Katalog pilot yang diperluas dan metadata fasilitas/unit tetap merupakan data uji, bukan data resmi instansi.
- `unit_booking_policies` menyimpan jendela pemesanan, kuota mingguan, minimal menit sebelum mulai, batas reschedule, dan pembatalan bebas sanksi. Seed memberi default yang dapat disunting; `unit_booking_holidays` dan `unit_closures` menjadi sumber penutupan kalender. API pengelolaan policy/admin belum tersedia.
- Reschedule memeriksa izin pemilik, status/waktu reservasi, aturan unit, dan sisa kapasitas sebelum memperbarui baris lama dalam transaksi yang sama. Audit lokal mencatat booking, pembatalan, dan reschedule.
- Ketiga route partner tetap persis `/api/public/facilities`, `/api/public/facilities/{facility_id}`, dan `/api/public/facilities/{facility_id}/availability` dengan shape yang sama. Nilai `remaining_capacity` kini dihitung dari jumlah reservasi aktif; identitas warga tetap tidak dikirim.
- Integrator Rencana Kunjungan adalah service terpisah, hanya membaca fasilitas/ketersediaan agregat CourtSlot, assessment/rekomendasi AERIVA, dan acara publik LocalLoop. Tidak menerima JWT/identitas warga, tidak memanggil operasi booking, dan kegagalannya tidak memblokir booking.
- API partner yang dibekukan tetap persis tiga path di atas. `type` publik dibatasi ke nilai contoh kontrak; pemetaan internal: taman/gedung/ruang terbuka → `park`, olahraga → `sports_field`, perpustakaan → `library`. Kategori internal seperti cafe/co-working tidak diekspos sebagai fasilitas partner sebelum kontrak enum/daftar type diklarifikasi; dokumentasikan sebagai keputusan kompatibilitas sampai ada jawaban pemilik.
- Katalog seed saat ini memetakan kategori internal ke contoh `type` publik yang disepakati. Dua fasilitas kafe memakai type fasilitas induk (`park`/`library`) agar tidak memperkenalkan enum baru; perlu konfirmasi kontrak sebelum type baru dipublikasikan.
- Pembayaran sandbox schema v5 tersedia pada Core dan UI konfirmasi mobile. CourtSlot hanya mencatat status simulasi, tidak menerima/menyimpan/memindahkan dana, dan tidak mengambil komisi. Tidak ada gateway sungguhan; status `PAID` simulasi bukan bukti transaksi uang.
