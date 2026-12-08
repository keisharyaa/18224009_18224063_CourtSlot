import { USE_MOCK } from '@/constants/config';
import { ApiError, coreApi } from '@/services/api';
import { mockServer } from '@/services/mock/server';
import type { CancelReservationInput, CreateReservationInput, MyQuota, Reservation } from './types';

interface CoreReservation {
  id: string;
  facility_id?: string;
  facility_name?: string;
  unit_id: string;
  unit_name?: string;
  start: string;
  end: string;
  status: string;
  slot_count: number;
  party_size: number;
  created_at?: string;
  total_fee?: number;
  refund_required?: boolean;
  source?: string;
  reschedule_count?: number;
}

function mapStatus(status: string): Reservation['status'] {
  if (status === 'PENDING_PAYMENT' || status === 'EXPIRED_UNPAID' || status === 'COMPLETED' || status === 'NO_SHOW') return status;
  return status === 'CONFIRMED' ? 'CONFIRMED' : 'CANCELLED';
}

function mapReservation(raw: CoreReservation, fallback: Partial<CreateReservationInput> = {}): Reservation {
  return {
    id: raw.id,
    facility_id: raw.facility_id ?? fallback.facility_id,
    facility_name: raw.facility_name ?? fallback.facility_name ?? 'Fasilitas',
    unit_id: raw.unit_id,
    unit_name: raw.unit_name ?? fallback.unit_name,
    date: raw.start.slice(0, 10),
    start_at: raw.start,
    end_at: raw.end,
    start_time: raw.start.slice(11, 16),
    end_time: raw.end.slice(11, 16),
    participants: raw.party_size,
    status: mapStatus(raw.status),
    total_price: raw.total_fee ?? 0,
    refund_required: raw.refund_required ?? false,
    created_at: raw.created_at ?? new Date().toISOString(),
    check_in_token: null,
  };
}

/** POST /api/v1/reservations */
export async function createReservation(input: CreateReservationInput): Promise<Reservation> {
  if (USE_MOCK) return mockServer.createReservation(input);
  const raw = await coreApi.post<CoreReservation>('/reservations', {
    unit_id: String(input.unit_id),
    start: input.start,
    slot_count: input.slot_count,
    party_size: input.party_size,
  });
  return mapReservation(raw, input);
}

/** GET /api/v1/reservations/me */
export function getMyReservations(signal?: AbortSignal): Promise<Reservation[]> {
  if (USE_MOCK) return mockServer.myReservations();
  return coreApi.get<{ items: CoreReservation[] }>('/reservations/me', { signal }).then(({ items }) => items.map((item) => mapReservation(item)));
}

/** GET /api/v1/me/quota */
export function getMyQuota(signal?: AbortSignal): Promise<MyQuota> {
  if (USE_MOCK) return mockServer.myQuota();
  return coreApi.get<MyQuota>('/me/quota', { signal });
}

/** Detail reservasi diambil dari endpoint daftar milik warga; Core tidak menyediakan GET per ID. */
export async function getReservation(id: string | number, signal?: AbortSignal): Promise<Reservation> {
  if (USE_MOCK) return mockServer.reservation(id);
  const list = await getMyReservations(signal);
  const found = list.find((reservation) => String(reservation.id) === String(id));
  if (found) return found;
  throw new ApiError('Reservasi tidak ditemukan pada akun ini.', 404, 'not_found', 'NOT_FOUND');
}

/** POST /api/v1/reservations/{reservation_id}/cancel */
export function cancelReservation(id: string | number, input: CancelReservationInput = {}): Promise<{ id: string; status: string; refund_required: boolean; refund_note?: string | null }> {
  if (USE_MOCK) return mockServer.cancelReservation(id).then((reservation) => ({
    id: String(reservation.id),
    status: 'CANCELLED_BY_USER',
    refund_required: false,
    refund_note: null,
  }));
  return coreApi.post<{ id: string; status: string; refund_required: boolean; refund_note?: string | null }>(
    `/reservations/${encodeURIComponent(String(id))}/cancel`,
    input.reason ? { reason: input.reason } : undefined,
  );
}
