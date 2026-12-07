# CourtSlot screen inventory

Source set reviewed: every screen SVG under `mobile/design-reference/Screen/` (18 SVGs, including `03 · Jelajah/daftar fasilitas.svg`) plus the shared style guide. Every screen file is a 360 × 800 dp frame. Labels and sample data below are transcribed from the visual references; sample values are design content, not backend defaults.

## Screen list and visible interaction

| Ref / file | Purpose and layout | Main components and visible interactions |
|---|---|---|
| `00 · Open.svg` | Brand splash on cream canvas; centered Slotty mark and CourtSlot wordmark, with clipped blue/yellow quarter-circle decorations. | No visible control; expected to hand off to login/session routing. Transition timing is NOT SPECIFIED. |
| `01 · Login.svg` | Citizen sign-in. Centered brand block above the form; cream canvas with decorative circles; small privacy note near bottom. | Email and password inputs, password visibility icon, “Lupa password?” link, yellow “Masuk”, “atau” divider, outlined “Belum punya akun? Daftar”. Forgot-password destination is NOT SPECIFIED. |
| `02a · Daftar.svg` | Registration form below a blue scalloped header with back arrow, “Daftar Akun”, subtitle, and Sunny. | Name, email, password, repeat password, consent checkbox (“Saya setuju data dipakai untuk reservasi”), disabled “Daftar” until valid, outlined route back to login. Confirm-password and consent are visible UX fields; the documented backend registration payload only accepts name/email/password. Consent persistence/endpoint is NOT SPECIFIED. |
| `02b · Daftar — validasi.svg` | Same registration screen in validation-error state. | Red input borders/tints and inline errors for required name, invalid email, minimum 8-character password, and mismatch. Main button remains disabled. |
| `03 · Jelajah/daftar fasilitas.svg` | Facility browsing list. Blue scalloped “Jelajah” header, search/filter row, facility list, bottom nav. | Search field; category chips Semua/Lapangan/Perpustakaan/Taman; facility cards with image/mascot, title, type/distance, unit-model/status chips (Slot/Kapasitas, Ada slot/Hampir penuh/Ditutup); card tap opens facility detail; bottom tabs Jelajah/Reservasi/Profil. |
| `04 · Detail dan slot (eksklusif).svg` | Exclusive-slot facility detail. Header shows facility name, agency, mascot; address/distance beneath. | Unit selector cards; horizontal date strip; three-column time-slot grid with available/full/closed/selected appearances; selected-slot summary (mock shows two consecutive slots); fixed yellow continue-to-confirmation action. |
| `05 · Detail dan sesi (kapasitas).svg` | Capacity-based facility detail with the same header, unit selection, and date strip. | Capacity unit cards; session list with time ranges, occupancy progress, remaining/total participant counts, and full/selected states; continue action. Core schema v4 supports capacity reservations and participant checks; payment and staff operations remain future work. |
| `06 · Konfirmasi.svg` | Booking review and confirmation. Blue scalloped header, facility/unit summary, date/time/tariff, scrollable policy content. | Participant count stepper; important-rules card; weekly quota progress; consent checkbox; fixed yellow “Konfirmasi Reservasi”. Participant count and quota are supported by the current Core API. Tariff metadata is available, but payment/total-price workflow and consent persistence are not implemented. |
| `07 · Reservasi (setelah konfirmasi).svg` | Reservation list after successful booking, “Mendatang” tab active. | Upcoming/history tabs; count; reservation cards with date medallion, facility/unit/time and status; QR check-in information banner; success banner; bottom nav. QR/check-in endpoints are NOT AVAILABLE in the current backend contract. |
| `08 · Detail reservasi.svg` | Reservation details. Header includes reservation ID and status chip. | Large QR panel and check-in timing hint; facility/unit/date/time/participant details; outlined danger “Batalkan Reservasi” action with cancellation cutoff note. QR generation/check-in details are NOT SPECIFIED by the backend. |
| `09 · Pembatalan.svg` | Cancellation bottom-sheet over dimmed reservation detail. | Title and reservation summary; reason choice chips (Jadwal berubah, Cuaca, Lainnya); free-cancellation policy banner; “Kembali” and red “Ya, Batalkan”. Backend cancel endpoint accepts no reason body, so reason capture/storage is NOT AVAILABLE. |
| `10 · Reservasi (setelah batal).svg` | Reservation history after cancellation. | “Mendatang/Riwayat” tabs with Riwayat active; cards display Dibatalkan, Selesai, Tidak hadir; cancellation banner; bottom nav. Current backend supports `CANCELLED_BY_USER` and `CONFIRMED` only; completed/no-show statuses are NOT AVAILABLE. |
| `11 · Profil.svg` | Citizen profile page. Blue scalloped header with email; profile card, about text, booking-stat section. | Verified profile badge; per-category quota/stat bars; “Ganti Akun” and “Keluar”; bottom nav. Backend has no profile/statistics endpoint; values are NOT VERIFIED against API. |
| `12 · Keluar.svg` | Centered logout confirmation modal on dimmed profile. | Slotty thinking/anxious state; “Keluar dari CourtSlot?” message; “Batal” and “Keluar”. Backend has no logout route; mobile logout should clear the locally stored token. |
| `13 · Konflik slot.svg` | Centered conflict modal over dimmed booking confirmation. | Anxious mascot; “Slot sudah terisi”; explanation; yellow “Lihat Slot Lain” and “Tutup”. Aligns with backend 409 `SLOT_UNAVAILABLE`; re-fetch availability after dismissing/choosing another time. |
| `14 · Reservasi kosong.svg` | Empty upcoming-reservations state. | Tabs remain visible; sleepy Slotty, “Belum ada reservasi” explanation, yellow “Jelajah Fasilitas”, bottom nav. Backend returns `{"items":[]}` for an empty current-user list. |
| `15 · Gagal terhubung.svg` | Facility-browse network error. Search/filter remain visible so the user retains context. | Anxious Slotty, “Tidak dapat terhubung” message, “Coba Lagi”, bottom nav. Retry should re-request the facility list; no dummy replacement content. |
| `16 · Memuat.svg` | Facility-browse loading state. Header/search/filter and bottom nav remain visible. | Thinking Slotty and facility-card skeletons with “Memuat fasilitas…” label. |

## Navigation and state flows shown

```text
Open → Login ↔ Daftar → Jelajah/list → Detail slot (exclusive or capacity) → Konfirmasi
                                                           ↓                     ↓
                                                Slot conflict modal       Reservasi Saya
                                                                              ↓
                                                                    Detail Reservasi → Pembatalan
                                                                              ↓                   ↓
                                                                           Profil ← Riwayat setelah batal
                                                                             ↓
                                                                      Keluar confirmation
```

This is a visual flow inferred from linked labels/actions in the screens. The SVGs do not include an interactive prototype, so exact transition behavior beyond visible buttons/links is NOT SPECIFIED.

## Reused components

- Blue scalloped page header with title/subtitle, back arrow as needed, and small mascot.
- Citizen bottom navigation; active item lifts into the yellow circle.
- Slotty character states and quarter-circle/cream decorative motif.
- Search input and category filter pills.
- Facility/unit/reservation cards, status chips, date strip, and time/capacity states.
- Fixed yellow primary action; outlined secondary action; red danger action.
- Error/success/warning banners, empty-state panel, skeleton list, centered alert dialog, and cancellation bottom sheet.

## Scope and contract notes for implementation

1. Implement shared tokens, typography, buttons, inputs, chips, cards, scalloped header, mascot placement, and bottom navigation before composing screens.
2. Start the working flow with Login/Register, then facility browse/loading/error/empty/list, exclusive-slot detail, confirmation, reservation list/detail, cancellation, and logout.
3. Core schema v4 and the mobile slot flow support capacity-based booking with a participant limit. Payment, staff-assisted booking, and capacity reporting remain unavailable.
4. Calendar, multi-slot, quota, and participant data can now be sourced from Core. Omit QR/check-in, completed/no-show, payment, role-only actions, and unsupported profile metrics; do not imply they are live features.
5. Resolve the citizen bottom-navigation difference before building navigation: style guide says five citizen tabs; all delivered screen mocks use three (Jelajah, Reservasi, Profil). The staff three-tab example is separate and outside these citizen screens.
6. Rebuild the visuals as native components. SVG assets may be used for standalone character/icon artwork if licensed and appropriate, but full-screen design exports are reference sheets, not screen backgrounds.
