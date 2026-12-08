/**
 * Konfigurasi runtime. Isi lewat file `.env` (lihat `.env.example`):
 *   EXPO_PUBLIC_API_URL         -> URL Core CourtSlot, dengan atau tanpa prefix /api/v1
 *   EXPO_PUBLIC_INTEGRATOR_URL  -> layanan integrator milik kita (agregasi AERIVA + LocalLoop)
 *   EXPO_PUBLIC_USE_MOCK        -> "true" untuk memakai fixture lokal tanpa backend
 *
 * PENTING: jangan pernah menaruh API key AERIVA/LocalLoop di sini atau di .env mobile.
 * Variabel EXPO_PUBLIC_* ikut ter-bundle ke aplikasi dan bisa dibaca siapa pun.
 * Key pihak ketiga hanya hidup di server integrator.
 */
const configuredApiUrl = (process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:8000').replace(/\/+$/, '');
export const CORE_URL = configuredApiUrl.replace(/\/api\/v1$/, '');
export const API_URL = configuredApiUrl.endsWith('/api/v1') ? configuredApiUrl : `${configuredApiUrl}/api/v1`;
export const INTEGRATOR_URL = (process.env.EXPO_PUBLIC_INTEGRATOR_URL ?? 'http://127.0.0.1:8100').replace(/\/+$/, '');
export const USE_MOCK = (process.env.EXPO_PUBLIC_USE_MOCK ?? 'false').toLowerCase() === 'true';

export const REQUEST_TIMEOUT_MS = 12_000;
/** Latensi buatan untuk mock supaya skeleton terlihat. */
export const MOCK_LATENCY_MS = 650;
/** Batas peserta default bila unit tidak mengirim kapasitas. */
export const DEFAULT_MAX_PARTICIPANTS = 30;
/** Ambang peringatan countdown pembayaran (detik). */
export const PAYMENT_WARNING_SECONDS = 120;
