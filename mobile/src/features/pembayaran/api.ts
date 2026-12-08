import { USE_MOCK } from '@/constants/config';
import { ApiError, coreApi } from '@/services/api';
import { mockServer } from '@/services/mock/server';
import type { PaymentConfirmResult, PaymentHold } from './types';

interface CorePayment {
  id: string;
  reservation_id: string;
  amount: number;
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED';
  reference_code: string;
  created_at: string;
  expires_at: string;
  server_time: string;
  reservation_status: string;
  label: string;
}

function mapPayment(raw: CorePayment): PaymentHold {
  const created = new Date(raw.created_at).getTime();
  const expires = new Date(raw.expires_at).getTime();
  return {
    id: raw.id,
    reservation_id: raw.reservation_id,
    status: raw.reservation_status === 'CANCELLED_BY_USER' || raw.status === 'CANCELLED'
      ? 'CANCELLED'
      : raw.reservation_status === 'EXPIRED_UNPAID' || raw.status === 'EXPIRED'
      ? 'EXPIRED_UNPAID'
      : raw.status === 'PAID' ? 'PAID' : 'PENDING_PAYMENT',
    amount: raw.amount,
    currency: 'IDR',
    lines: [{ label: 'Total reservasi', amount: raw.amount }],
    simulation_code: raw.reference_code,
    hold_seconds: Math.max(0, Math.floor((expires - created) / 1000)),
    expires_at: raw.expires_at,
    server_time: raw.server_time,
  };
}

/** GET /api/v1/reservations/{reservation_id}/payment */
export async function getPayment(reservationId: string | number, signal?: AbortSignal): Promise<PaymentHold> {
  if (USE_MOCK) return mockServer.payment(reservationId);
  const raw = await coreApi.get<CorePayment>(`/reservations/${encodeURIComponent(String(reservationId))}/payment`, { signal });
  return mapPayment(raw);
}

/** POST /api/v1/payments/{payment_id}/confirm; there is no request body. */
export async function confirmPayment(reservationId: string | number, signal?: AbortSignal): Promise<PaymentConfirmResult> {
  if (USE_MOCK) {
    const payment = await mockServer.payment(reservationId);
    return mockServer.confirmPayment(reservationId, payment.simulation_code, `confirm-payment-${reservationId}`);
  }
  const payment = await getPayment(reservationId, signal);
  if (payment.status === 'CANCELLED') {
    throw new ApiError('Reservasi telah dibatalkan; pembayaran tidak dapat dikonfirmasi.', 409, 'conflict', 'PAYMENT_CANCELLED');
  }
  if (payment.status === 'EXPIRED_UNPAID') {
    throw new ApiError('Waktu tahan pembayaran sudah habis.', 409, 'conflict', 'PAYMENT_EXPIRED');
  }
  const result = await coreApi.post<Omit<PaymentConfirmResult, 'status'> & { status: 'PAID' | 'PENDING' }>(
    `/payments/${encodeURIComponent(payment.id)}/confirm`,
    undefined,
    { signal },
  );
  return {
    ...result,
    status: result.status === 'PAID' ? 'PAID' : 'PENDING_PAYMENT',
  };
}
