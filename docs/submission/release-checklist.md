# Checklist bukti release — 10 Desember 2026

## Dilaporkan berhasil oleh pemilik

- Core STB melalui `https://courtslot.stei.fun`; SQLite schema v5, `PRAGMA quick_check=ok`, 12 reservasi tetap utuh.
- Integrator Docker laptop dalam mode real; HTTPS melalui gateway STB dan Tailscale; Rencana Kunjungan menunjukkan AERIVA dan LocalLoop tersedia.
- Expo Web, APK EAS `31b3c1b5-79ec-459c-a563-0e9c06f381a8`, serta pengujian HP dan emulator.

Pernyataan di atas berasal dari pemilik. Simpan bukti waktu, versi commit/image, screenshot, dan log yang disanitasi sebelum dipakai sebagai klaim formal pada PDF/video.

## Belum dikonfirmasi atau belum lengkap

- [ ] API Registry: entri, URL, akses, dan bukti pemeriksaan.
- [ ] Kesepakatan README/dokumentasi mitra dengan AERIVA dan LocalLoop, termasuk perubahan kontrak yang disetujui.
- [ ] VM cadangan, backup/restore, acceptance, dan rollback yang benar-benar dicoba.
- [ ] Video demo gabungan dan README.pdf final beserta screenshot/URL/build.
- [ ] Akun demo fiktif dan instruksi login yang aman untuk penguji.
- [ ] Rubrik Jest vs implementasi Vitest: minta konfirmasi apakah Vitest diterima; jangan mengklaim Jest sudah dipakai.
- [ ] Hasil tes dan coverage terbaru pada commit release yang akan dikumpulkan.

Pembayaran CourtSlot tetap sandbox/simulasi; jangan klaim transaksi uang nyata. Admin/petugas, check-in resmi, dan penutupan otomatis tidak boleh diklaim selesai hanya dari rancangan DDD.