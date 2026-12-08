/**
 * Amplop status per sumber dari integrator.
 * ASUMSI KONTRAK: integrator membungkus setiap sumber eksternal dengan bentuk ini.
 *   available   -> data terisi
 *   not_covered -> wilayah/tanggal di luar cakupan sumber (bukan berarti aman)
 *   error       -> sumber gagal / timeout
 */
export type SourceStatus = 'available' | 'not_covered' | 'error';

export interface SourceEnvelope<T> {
  status: SourceStatus;
  source: string;
  data: T | null;
  message?: string | null;
  updated_at?: string | null;
  stale?: boolean;
  cached?: boolean;
  integration_mode?: 'real' | 'mock';
}

export interface IntegratorSource {
  status: 'ok' | 'stale' | 'unavailable' | 'not_covered';
  cached: boolean;
  stale: boolean;
  updated_at: string | null;
  error_code: string | null;
  message: string | null;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  page_size: number;
  total?: number | null;
  next_page: number | null;
}
