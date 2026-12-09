const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const DAYS_LONG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONTHS_LONG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const pad = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD dalam zona waktu lokal perangkat. */
export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parse YYYY-MM-DD sebagai tanggal lokal (bukan UTC). */
export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDays(d: Date, days: number): Date {
  const n = new Date(d);
  n.setDate(n.getDate() + days);
  return n;
}

export function dayShort(d: Date) {
  return DAYS_SHORT[d.getDay()];
}

export function monthShort(d: Date) {
  return MONTHS_SHORT[d.getMonth()];
}

/** "Sel, 24 Nov 2026" */
export function formatDateMedium(input: string | Date): string {
  const d = typeof input === 'string' ? (input.length === 10 ? parseISODate(input) : new Date(input)) : input;
  return `${DAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

/** "Selasa, 8 Desember 2026" */
export function formatDateLong(d: Date): string {
  return `${DAYS_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

/** "Sab, 21 Nov · 13.00" */
export function formatEventDate(iso: string): string {
  const d = new Date(iso);
  return `${DAYS_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} · ${pad(d.getHours())}.${pad(d.getMinutes())}`;
}

/** "13:00" -> "13.00" (format Indonesia di Figma). */
export function formatTime(hhmm: string): string {
  if (hhmm.includes('T')) {
    const date = new Date(hhmm);
    if (!Number.isNaN(date.getTime())) {
      return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date).replace(':', '.');
    }
  }
  return hhmm.replace(':', '.');
}

/** "13.00–15.00" */
export function formatTimeRange(start: string, end: string): string {
  return `${formatTime(start)}–${formatTime(end)}${start.includes('T') && end.includes('T') ? ' WIB' : ''}`;
}

export function formatRupiah(amount: number): string {
  if (amount === 0) return 'Rp0';
  return `Rp${Math.round(amount).toLocaleString('id-ID').replace(/,/g, '.')}`;
}

/** "Diperbarui 5 menit lalu" */
export function formatRelative(iso?: string | null, now = Date.now()): string {
  if (!iso) return 'Waktu pembaruan tidak diketahui';
  const diff = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (diff < 1) return 'baru saja';
  if (diff < 60) return `${diff} menit lalu`;
  const h = Math.round(diff / 60);
  if (h < 24) return `${h} jam lalu`;
  return formatDateMedium(new Date(iso));
}

export function greeting(d = new Date()): string {
  const h = d.getHours();
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function firstName(name?: string | null): string {
  return (name ?? '').trim().split(/\s+/)[0] || 'Warga';
}

/** mm:ss */
export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

export function minutesBetween(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  return eh * 60 + em - (sh * 60 + sm);
}
