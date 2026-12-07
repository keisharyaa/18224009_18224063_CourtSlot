# Delta terhadap DDD revisi CourtSlot

Dokumen ini mencatat keputusan produk yang lebih baru daripada DDD revisi. DDD utama belum diubah; perubahan berikut perlu diterapkan konsisten pada laporan DDD, README, kontrak API, dan implementasi.

## Perbedaan dan keputusan

| Bagian DDD | Keputusan CourtSlot terbaru | Dampak model/API |
|---|---|---|
| R16 — tarif/pembayaran | CourtSlot hanya menampilkan tarif instansi dan mencatat status dari kanal resmi dalam mode simulasi. CourtSlot tidak menerima, memegang, memindahkan dana, atau mengambil komisi. | Tambahkan `PENDING_PAYMENT` dan `EXPIRED_UNPAID`; Payment memakai `SANDBOX`, tidak menyimpan data kartu/rekening; pembatalan sesudah `PAID` hanya mencatat `refund_required` beserta instruksi pengembalian di luar aplikasi. Semua UI menampilkan “Mode simulasi, tidak ada uang yang diproses”. |
| Status reservasi | Selain status DDD `CONFIRMED`, `CHECKED_IN`, `COMPLETED`, `NO_SHOW`, `CANCELLED_BY_USER`, `CANCELLED_BY_STAFF`, dan `CANCELLED_BY_CLOSURE`, tambahkan `PENDING_PAYMENT` dan `EXPIRED_UNPAID`. | Slot/kapasitas berstatus `PENDING_PAYMENT` tetap ditahan, dihitung untuk kuota/R01/R02, dan tampil `full` pada API partner sampai dibayar atau kedaluwarsa. |
| Rencana Kunjungan | Hanya membaca dan menyajikan data CourtSlot, AERIVA, dan LocalLoop. Tidak membuat, mengubah, atau membatalkan reservasi. | Pemesanan selalu dilakukan mobile langsung ke Core API dengan JWT; integrator tidak menerima JWT maupun identitas warga dan bukan proxy booking. Kondisi cuaca/acara hanya peringatan/informasi; hanya penutupan resmi instansi boleh membatalkan otomatis. |
| Sumber Rencana Kunjungan | Sumber yang disetujui hanya AERIVA dan LocalLoop selain API baca CourtSlot. | Hapus Open-Meteo dan sumber “kondisi akses/kelompok kedua” dari scope, kode, konfigurasi, UI, diagram, dan panduan. Kegagalan dicatat terpisah per sumber dan tidak menghalangi booking. |
| LocalLoop | Lokasi acara hanyalah teks tanpa koordinat. Tampilkan sebagai “Kegiatan di kota ini pada tanggal tersebut”. | Tidak menganggap acara berada di fasilitas tertentu kecuali teks lokasi secara eksplisit menyebut nama fasilitas setelah normalisasi; bila cocok, beri label “lokasi tertulis menyebut fasilitas ini”. Acara tidak mengubah ketersediaan/reservasi. |
| Penutupan dan jadwal ulang | Keputusan produk menambahkan prioritas pemesan saat reservasi dibatalkan oleh penutupan resmi. | Asumsi implementasi: `priority_until = waktu penutupan + 24 jam`; selama itu pemesan mendapat satu kesempatan booking ulang yang melewati kuota dan batas jendela. Tetap wajib memenuhi jam operasional, kapasitas, dan tidak boleh menimpa reservasi lain. Asumsi ini perlu disahkan pemilik domain. |
| Check-in QR | Payload QR harus bertanda tangan HMAC dan memakai rahasia dari environment. | Asumsi waktu awal: check-in dibuka 15 menit sebelum waktu mulai dan ditutup 15 menit sesudahnya; angka harus berasal dari konfigurasi, bukan konstanta bisnis. QR tidak boleh sekadar mengodekan ID reservasi. |
| Kategori kuota | Kategori kuota adalah `OLAHRAGA`, `TAMAN_GEDUNG`, dan `RUANG_BACA`; kafe/co-working tidak memiliki kategori kuota (`null`). | Mapping internal: lapangan/kolam/skatepark → `OLAHRAGA`; taman/gedung serbaguna/balai warga/pusat kreatif → `TAMAN_GEDUNG`; perpustakaan → `RUANG_BACA`. Nilai default per unit/policy, dapat diubah instansi. |
| Enum `facility.type` partner | Kontrak AERIVA v1.0.0 hanya memberi contoh `park`, `sports_field`, `library`, tanpa deklarasi enum tertutup. Status keterbukaan enum belum dikonfirmasi. | Untuk menjaga kompatibilitas, endpoint publik memetakan tipe internal ke nilai contoh yang sudah ada dan tidak mengeluarkan `cafe`, `coworking`, atau type baru sampai pemilik kontrak mengonfirmasi. Detail keputusan ada di `contract-decisions.md`. |

## Pekerjaan dokumen DDD

1. Ubah R16 menjadi “CourtSlot tidak menerima dana; hanya mencatat status pembayaran dari kanal simulasi resmi”.
2. Tambahkan Payment dan status reservasi `PENDING_PAYMENT`/`EXPIRED_UNPAID` pada state machine serta relasi aggregate.
3. Tegaskan Rencana Kunjungan read-only dan sumbernya hanya AERIVA/LocalLoop; hilangkan Open-Meteo/kondisi akses kedua.
4. Tambahkan aturan privasi bahwa integrator tidak menerima JWT/identitas dan booking dilakukan langsung mobile → Core API.
5. Tambahkan asumsi prioritas jadwal ulang 24 jam dan jendela QR ±15 menit sebagai nilai konfigurasi yang memerlukan validasi pemilik domain.
6. Pertahankan semua angka bisnis (H-14, kuota mingguan, menit minimum, strike, hold pembayaran, dan batas lain) sebagai nilai default konfigurasi/seed, bukan hard-code.

## Status

Catatan delta ini adalah keputusan produk/implementasi, bukan bukti bahwa seluruh perilaku telah tersedia atau dikonfirmasi oleh mitra. Core schema v5 dan UI warga menjalankan pencatatan pembayaran sandbox (`PENDING_PAYMENT` → `PAID`/`CONFIRMED`) tanpa memproses uang; QR, strike, role, notifikasi, closure workflow, dan pengembalian dana tetap belum diimplementasikan. Kontrak resmi AERIVA yang ditemukan adalah dokumen v1.0.0 tanggal 22 November 2026; kontrak LocalLoop yang terpisah dan konfirmasi tertulis terbaru AERIVA tidak ditemukan di repository. Adapter mode real diarahkan ke URL kontrak tetapi koneksi belum diverifikasi dengan kredensial asli.
