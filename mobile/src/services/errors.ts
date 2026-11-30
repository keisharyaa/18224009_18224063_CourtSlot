import axios from 'axios';
import type { ApiErrorResponse } from '@/features/auth/types';

export function getApiErrorMessage(error: unknown, fallback: string) {
  if (!axios.isAxiosError<ApiErrorResponse>(error)) return fallback;
  if (!error.response) return 'Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.';
  const data = error.response.data;
  if (data?.error?.code === 'SLOT_UNAVAILABLE') return 'Slot ini sudah tidak tersedia. Pilih slot lain.';
  if (data?.error?.code === 'NOT_FOUND') return 'Data tidak ditemukan atau sudah tidak tersedia.';
  if (data?.error?.code === 'SOURCE_UNAVAILABLE') return 'Layanan sedang tidak tersedia. Coba lagi nanti.';
  if (data?.error?.message) return data.error.message;
  if (error.response.status === 422) return 'Permintaan tidak valid. Periksa kembali pilihan Anda.';
  return fallback;
}
