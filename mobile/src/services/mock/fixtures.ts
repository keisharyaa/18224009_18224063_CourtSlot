/**
 * Data uji untuk USE_MOCK. Semua nama/email fiktif; tidak ada data pribadi asli.
 * Tanggal dibuat relatif terhadap hari ini supaya layar selalu tampak "hidup".
 */
import type { SessionUser } from '@/features/auth/types';
import type { PublicEvent, EventCategory } from '@/features/acara/types';
import type { FacilityDetail, Slot, SlotStatus } from '@/features/fasilitas/types';
import type { AerivaSummary, EnvironmentForecast } from '@/features/lingkungan/types';
import type { Reservation } from '@/features/reservasi/types';
import { addDays, toISODate } from '@/utils/format';

export const MOCK_USER: SessionUser = { id: 1, name: 'Budi Santoso', email: 'budi@contoh.test', verified: true };
/** Kredensial uji untuk mode mock (bukan password asli). */
export const MOCK_PASSWORD = 'rahasia123';

const today = new Date();
const iso = (offset: number) => toISODate(addDays(today, offset));
const at = (offset: number, hh: number, mm = 0) => {
  const d = addDays(today, offset);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
};

export const MOCK_FACILITIES: FacilityDetail[] = [
  {
    id: 1,
    name: 'Taman Cibeunying',
    type: 'taman',
    agency: 'Dinas Pertamanan',
    address: 'Jl. Cibeunying, Bandung',
    distance_km: 1.2,
    is_open: true,
    open_hours: '06.00–18.00',
    booking_mode: 'slot',
    availability_hint: 'available',
    units: [
      { id: 11, facility_id: 1, name: 'Pavilion A', booking_mode: 'slot', capacity: 30, max_participants: 30, slot_minutes: 60, max_consecutive_slots: 3, price: 0, description: 'Maks 30 orang · 3 slot' },
      { id: 12, facility_id: 1, name: 'Area Piknik', booking_mode: 'capacity', capacity: 60, max_participants: 10, slot_minutes: 120, price: 0, description: 'Kapasitas 60 orang' },
    ],
    rules: ['Pesan H-14 s.d. 2 jam sebelum mulai', 'Maks 2 reservasi aktif per pekan', 'Batal gratis hingga 2 jam sebelum mulai', 'Check-in QR, tenggang 15 menit'],
  },
  {
    id: 2,
    name: 'Lapangan Basket Merdeka',
    type: 'lapangan',
    agency: 'Dispora Kota',
    address: 'Jl. Merdeka, Bandung',
    distance_km: 2.4,
    is_open: true,
    open_hours: '06.00–21.00',
    booking_mode: 'slot',
    availability_hint: 'available',
    units: [
      { id: 21, facility_id: 2, name: 'Lapangan 1', booking_mode: 'slot', capacity: 12, max_participants: 12, slot_minutes: 60, max_consecutive_slots: 2, price: 25000, description: 'Lapangan outdoor · lampu malam' },
      { id: 22, facility_id: 2, name: 'Lapangan 2', booking_mode: 'slot', capacity: 12, max_participants: 12, slot_minutes: 60, max_consecutive_slots: 2, price: 25000, description: 'Lapangan outdoor' },
    ],
    rules: ['Gunakan sepatu olahraga', 'Batal gratis hingga 2 jam sebelum mulai', 'Bayar dalam 15 menit setelah memesan'],
  },
  {
    id: 3,
    name: 'Perpustakaan Kota',
    type: 'perpustakaan',
    agency: 'Dinas Perpustakaan',
    address: 'Jl. Seram, Bandung',
    distance_km: 2.9,
    is_open: true,
    open_hours: '08.00–17.00',
    booking_mode: 'capacity',
    availability_hint: 'almost_full',
    units: [
      { id: 31, facility_id: 3, name: 'Ruang Baca Lt.2', booking_mode: 'capacity', capacity: 40, max_participants: 1, slot_minutes: 120, price: 0, description: 'Kapasitas 40 orang · Gratis' },
      { id: 32, facility_id: 3, name: 'Ruang Diskusi 1', booking_mode: 'slot', capacity: 8, max_participants: 8, slot_minutes: 120, max_consecutive_slots: 1, price: 0, description: 'Maks 8 orang · 2 slot · Gratis' },
    ],
    rules: ['Jaga ketenangan', 'Maks 1 sesi per hari', 'Check-in QR, tenggang 15 menit'],
  },
  {
    id: 4,
    name: 'Gedung Serbaguna Timur',
    type: 'gedung',
    agency: 'Bagian Umum Pemkot',
    address: 'Jl. Ahmad Yani, Bandung',
    distance_km: 4,
    is_open: false,
    open_hours: 'Tutup sementara',
    booking_mode: 'slot',
    availability_hint: 'closed',
    units: [{ id: 41, facility_id: 4, name: 'Aula Utama', booking_mode: 'slot', capacity: 200, max_participants: 200, slot_minutes: 240, price: 150000, description: 'Kapasitas 200 orang' }],
    rules: ['Penutupan resmi: pemeliharaan atap'],
  },
  {
    id: 5,
    name: 'Taman Lansia',
    type: 'taman',
    agency: 'Dinas Pertamanan',
    address: 'Jl. Cisangkuy, Bandung',
    distance_km: 3.1,
    is_open: true,
    open_hours: '06.00–18.00',
    booking_mode: 'capacity',
    availability_hint: 'available',
    units: [{ id: 51, facility_id: 5, name: 'Amfiteater', booking_mode: 'capacity', capacity: 50, max_participants: 20, slot_minutes: 120, price: 0, description: 'Slot · s/d tiba +50 peserta' }],
    rules: ['Dilarang membawa pengeras suara tanpa izin'],
  },
  {
    id: 6,
    name: 'Lapangan Voli Gasibu',
    type: 'lapangan',
    agency: 'Dispora Kota',
    address: 'Jl. Diponegoro, Bandung',
    distance_km: 3.6,
    is_open: true,
    open_hours: '06.00–20.00',
    booking_mode: 'slot',
    availability_hint: 'almost_full',
    units: [{ id: 61, facility_id: 6, name: 'Lapangan Voli', booking_mode: 'slot', capacity: 14, max_participants: 14, slot_minutes: 60, max_consecutive_slots: 2, price: 0, description: 'Maks 14 orang' }],
    rules: ['Batal gratis hingga 2 jam sebelum mulai'],
  },
];

/** Pola slot deterministik per unit+tanggal agar tampilan konsisten. */
export function buildMockSlots(unitId: number, date: string, slotMinutes: number, capacityMode: boolean): Slot[] {
  const startHour = 7;
  const endHour = capacityMode ? 17 : 17;
  const step = Math.max(60, slotMinutes);
  const out: Slot[] = [];
  let seed = unitId * 31 + Number(date.replace(/-/g, '').slice(-3));
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const isToday = date === toISODate(new Date());
  const nowH = new Date().getHours();
  for (let m = startHour * 60; m + step <= endHour * 60; m += step) {
    const sh = Math.floor(m / 60);
    const start = `${String(sh).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const em = m + step;
    const end = `${String(Math.floor(em / 60)).padStart(2, '0')}:${String(em % 60).padStart(2, '0')}`;
    const r = rand();
    let status: SlotStatus = r < 0.18 ? 'booked' : r < 0.26 ? 'closed' : r < 0.42 ? 'limited' : 'available';
    if (isToday && sh <= nowH + 1) status = 'closed';
    const capacity = capacityMode ? 40 : null;
    const remaining = capacityMode ? (status === 'booked' ? 0 : status === 'limited' ? 6 : Math.round(12 + r * 25)) : null;
    out.push({ id: `${unitId}-${date}-${start}`, start, end, status, capacity, remaining });
  }
  return out;
}

export const MOCK_RESERVATIONS: Reservation[] = [
  {
    id: 1042,
    code: `RSV-${iso(2).replace(/-/g, '')}-0042`,
    facility_id: 1,
    facility_name: 'Taman Cibeunying',
    unit_id: 11,
    unit_name: 'Pavilion A',
    date: iso(2),
    start_time: '13:00',
    end_time: '15:00',
    participants: 10,
    status: 'CONFIRMED',
    total_price: 0,
    created_at: at(-1, 9),
    check_in_token: 'CS-CHECKIN-1042-DEMO',
    cancel_free_until: at(2, 11),
  },
  {
    id: 1043,
    code: `RSV-${iso(4).replace(/-/g, '')}-0043`,
    facility_id: 3,
    facility_name: 'Perpustakaan Kota',
    unit_id: 31,
    unit_name: 'Ruang Baca Lt.2',
    date: iso(4),
    start_time: '10:00',
    end_time: '12:00',
    participants: 1,
    status: 'CONFIRMED',
    total_price: 0,
    created_at: at(-1, 10),
    check_in_token: 'CS-CHECKIN-1043-DEMO',
    cancel_free_until: at(4, 8),
  },
  {
    id: 1044,
    code: `RSV-${iso(6).replace(/-/g, '')}-0044`,
    facility_id: 2,
    facility_name: 'Lapangan Basket Merdeka',
    unit_id: 21,
    unit_name: 'Lapangan 1',
    date: iso(6),
    start_time: '16:00',
    end_time: '17:00',
    participants: 8,
    status: 'PENDING_PAYMENT',
    total_price: 25000,
    created_at: new Date().toISOString(),
    payment_expires_at: new Date(Date.now() + 9 * 60 * 1000).toISOString(),
  },
  {
    id: 1031,
    code: `RSV-${iso(-3).replace(/-/g, '')}-0031`,
    facility_id: 1,
    facility_name: 'Taman Cibeunying',
    unit_id: 11,
    unit_name: 'Pavilion A',
    date: iso(-3),
    start_time: '13:00',
    end_time: '15:00',
    participants: 12,
    status: 'CANCELLED',
    total_price: 0,
    created_at: at(-6, 9),
  },
  {
    id: 1028,
    code: `RSV-${iso(-6).replace(/-/g, '')}-0028`,
    facility_id: 2,
    facility_name: 'Lapangan Basket Merdeka',
    unit_id: 21,
    unit_name: 'Lapangan 1',
    date: iso(-6),
    start_time: '16:00',
    end_time: '17:00',
    participants: 10,
    status: 'COMPLETED',
    total_price: 25000,
    created_at: at(-9, 9),
  },
  {
    id: 1025,
    code: `RSV-${iso(-9).replace(/-/g, '')}-0025`,
    facility_id: 3,
    facility_name: 'Perpustakaan Kota',
    unit_id: 31,
    unit_name: 'Ruang Baca Lt.2',
    date: iso(-9),
    start_time: '10:00',
    end_time: '12:00',
    participants: 1,
    status: 'NO_SHOW',
    total_price: 0,
    created_at: at(-12, 9),
  },
  {
    id: 1020,
    code: `RSV-${iso(-1).replace(/-/g, '')}-0020`,
    facility_id: 2,
    facility_name: 'Lapangan Basket Merdeka',
    unit_id: 22,
    unit_name: 'Lapangan 2',
    date: iso(-1),
    start_time: '18:00',
    end_time: '19:00',
    participants: 6,
    status: 'EXPIRED_UNPAID',
    total_price: 25000,
    created_at: at(-2, 9),
  },
];

export const MOCK_EVENT_CATEGORIES: EventCategory[] = [
  { key: 'olahraga', label: 'Olahraga' },
  { key: 'budaya', label: 'Budaya' },
  { key: 'literasi', label: 'Literasi' },
  { key: 'komunitas', label: 'Komunitas' },
  { key: 'lingkungan', label: 'Lingkungan' },
];

const EVENT_SEEDS: Array<Omit<PublicEvent, 'id' | 'start_at' | 'end_at'> & { day: number; hour: number; dur: number }> = [
  { title: 'Senam Pagi Bersama Warga', category: 'olahraga', category_label: 'Olahraga', location_name: 'Taman Cibeunying', address: 'Jl. Cibeunying, Bandung', organizer: 'Komunitas Sehat Bandung', summary: 'Senam aerobik ringan terbuka untuk semua usia.', is_free: true, facility_id: 1, day: 1, hour: 6, dur: 2 },
  { title: 'Dongeng Akhir Pekan', category: 'literasi', category_label: 'Literasi', location_name: 'Perpustakaan Kota', address: 'Jl. Seram, Bandung', organizer: 'Dinas Perpustakaan', summary: 'Sesi dongeng interaktif untuk anak 4–10 tahun.', is_free: true, facility_id: 3, day: 3, hour: 10, dur: 2 },
  { title: 'Pasar Kriya Lokal', category: 'budaya', category_label: 'Budaya', location_name: 'Balai Kota Bandung', address: 'Jl. Wastukencana, Bandung', organizer: 'Forum UMKM Kota', summary: 'Pameran dan bazar kerajinan tangan warga.', is_free: true, facility_id: null, day: 4, hour: 9, dur: 8 },
  { title: 'Turnamen 3x3 Antar-RW', category: 'olahraga', category_label: 'Olahraga', location_name: 'Lapangan Basket Merdeka', address: 'Jl. Merdeka, Bandung', organizer: 'Karang Taruna', summary: 'Kompetisi basket 3x3 untuk remaja 15–21 tahun.', is_free: false, facility_id: 2, day: 5, hour: 15, dur: 4 },
  { title: 'Bersih Sungai Cikapundung', category: 'lingkungan', category_label: 'Lingkungan', location_name: 'Bantaran Cikapundung', address: 'Jl. Siliwangi, Bandung', organizer: 'Relawan Hijau', summary: 'Aksi bersih sungai, alat disediakan panitia.', is_free: true, facility_id: null, day: 6, hour: 7, dur: 3 },
  { title: 'Klub Baca Fiksi', category: 'literasi', category_label: 'Literasi', location_name: 'Perpustakaan Kota', address: 'Jl. Seram, Bandung', organizer: 'Komunitas Pembaca', summary: 'Diskusi buku bulanan, terbuka untuk umum.', is_free: true, facility_id: 3, day: 8, hour: 16, dur: 2 },
  { title: 'Pentas Angklung Taman', category: 'budaya', category_label: 'Budaya', location_name: 'Taman Lansia', address: 'Jl. Cisangkuy, Bandung', organizer: 'Sanggar Seni Kota', summary: 'Pertunjukan angklung sore di amfiteater.', is_free: true, facility_id: 5, day: 9, hour: 16, dur: 2 },
  { title: 'Lokakarya Kompos Rumah', category: 'lingkungan', category_label: 'Lingkungan', location_name: 'Taman Cibeunying', address: 'Jl. Cibeunying, Bandung', organizer: 'Bank Sampah Kota', summary: 'Belajar membuat kompos dari sampah dapur.', is_free: true, facility_id: 1, day: 11, hour: 9, dur: 3 },
  { title: 'Kopdar Komunitas Lari', category: 'komunitas', category_label: 'Komunitas', location_name: 'Lapangan Gasibu', address: 'Jl. Diponegoro, Bandung', organizer: 'Bandung Runners', summary: 'Lari santai 5K dilanjut sarapan bersama.', is_free: true, facility_id: 6, day: 12, hour: 6, dur: 2 },
  { title: 'Kelas Fotografi Ponsel', category: 'komunitas', category_label: 'Komunitas', location_name: 'Perpustakaan Kota', address: 'Jl. Seram, Bandung', organizer: 'Komunitas Foto Kota', summary: 'Dasar komposisi foto dengan ponsel.', is_free: true, facility_id: 3, day: 13, hour: 13, dur: 2 },
  { title: 'Yoga Senja', category: 'olahraga', category_label: 'Olahraga', location_name: 'Taman Lansia', address: 'Jl. Cisangkuy, Bandung', organizer: 'Komunitas Yoga Kota', summary: 'Yoga ringan menjelang matahari terbenam.', is_free: true, facility_id: 5, day: 15, hour: 16, dur: 1 },
  { title: 'Festival Kuliner Sunda', category: 'budaya', category_label: 'Budaya', location_name: 'Alun-alun Bandung', address: 'Jl. Asia Afrika, Bandung', organizer: 'Disbudpar Kota', summary: 'Festival kuliner tradisional dua hari.', is_free: true, facility_id: null, day: 18, hour: 10, dur: 9 },
];

export const MOCK_EVENTS: PublicEvent[] = EVENT_SEEDS.map((e, i) => {
  const { day, hour, dur, ...rest } = e;
  return {
    ...rest,
    id: `ll-${1000 + i}`,
    start_at: at(day, hour),
    end_at: at(day, hour + dur),
    description: `${e.summary}\n\nAcara ini dikelola oleh ${e.organizer}. Informasi di CourtSlot hanya ringkasan; jadwal dan pendaftaran resmi ada di LocalLoop.`,
    external_url: `https://localloop.example/events/ll-${1000 + i}`,
  };
});

export const MOCK_AERIVA_SUMMARY: AerivaSummary = {
  area_name: 'Bandung Tengah',
  level: 'MODERATE',
  headline: 'Udara sedang, UV tinggi pukul 11.00–14.00',
  main_indicator: { label: 'Kualitas udara', value: 'AQI 68' },
  recommended_time: { start: '06:00', end: '10:00', level: 'GOOD', reason: 'Udara paling bersih dan UV rendah' },
};

export const MOCK_FORECAST: EnvironmentForecast = {
  area_name: 'Bandung Tengah',
  date: iso(0),
  level: 'MODERATE',
  headline: 'Udara sedang, UV tinggi siang hari, hujan ringan sore',
  indicators: { aqi: 68, aqi_label: 'Sedang', temperature_c: 27, uv_index: 8, weather_label: 'Berawan', weather_icon: 'cloud', rain_probability: 40 },
  periods: [
    { key: 'pagi', label: 'Pagi', start: '06:00', end: '10:00', level: 'GOOD', indicators: { aqi: 42, aqi_label: 'Baik', temperature_c: 21, uv_index: 3, weather_label: 'Cerah', weather_icon: 'sun', rain_probability: 5 } },
    { key: 'siang', label: 'Siang', start: '10:00', end: '14:00', level: 'CAUTION', indicators: { aqi: 71, aqi_label: 'Sedang', temperature_c: 30, uv_index: 9, weather_label: 'Terik', weather_icon: 'sun', rain_probability: 10 }, note: 'UV sangat tinggi, batasi aktivitas luar ruang' },
    { key: 'sore', label: 'Sore', start: '14:00', end: '18:00', level: 'MODERATE', indicators: { aqi: 64, aqi_label: 'Sedang', temperature_c: 26, uv_index: 4, weather_label: 'Hujan ringan', weather_icon: 'cloud-rain', rain_probability: 70 } },
    { key: 'malam', label: 'Malam', start: '18:00', end: '22:00', level: 'MODERATE', indicators: { aqi: 75, aqi_label: 'Sedang', temperature_c: 22, uv_index: 0, weather_label: 'Berawan', weather_icon: 'cloud', rain_probability: 30 } },
  ],
  recommendations: [
    { start: '06:00', end: '10:00', level: 'GOOD', reason: 'Udara paling bersih (AQI 42) dan UV rendah. Cocok untuk olahraga luar ruang.' },
    { start: '14:00', end: '16:00', level: 'MODERATE', reason: 'UV turun, tapi bawa payung: peluang hujan naik setelah 15.00.' },
  ],
};
