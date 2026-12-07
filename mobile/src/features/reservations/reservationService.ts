import { httpClient } from '@/services/http/client';
import type { CreateReservationPayload, CreatedReservation, PaymentConfirmation, ReservationListResponse, ReservationPayment } from './types';

export async function getMyReservations() {
  const response = await httpClient.get<ReservationListResponse>('/api/v1/reservations/me');
  return response.data.items;
}

export async function createReservation(payload: CreateReservationPayload) {
  const response = await httpClient.post<CreatedReservation>('/api/v1/reservations', payload);
  return response.data;
}

export async function cancelReservation(reservationId: string) {
  const response = await httpClient.post<{ id: string; status: 'CANCELLED_BY_USER'; refund_required?: boolean; refund_note?: string | null }>(`/api/v1/reservations/${encodeURIComponent(reservationId)}/cancel`);
  return response.data;
}

export async function getReservationPayment(reservationId: string) {
  const response = await httpClient.get<ReservationPayment>(`/api/v1/reservations/${encodeURIComponent(reservationId)}/payment`);
  return response.data;
}

export async function confirmSandboxPayment(paymentId: string) {
  const response = await httpClient.post<PaymentConfirmation>(`/api/v1/payments/${encodeURIComponent(paymentId)}/confirm`);
  return response.data;
}
