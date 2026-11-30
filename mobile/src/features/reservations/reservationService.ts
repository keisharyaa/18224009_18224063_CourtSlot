import { httpClient } from '@/services/http/client';
import type { CreateReservationPayload, CreatedReservation, ReservationListResponse } from './types';

export async function getMyReservations() {
  const response = await httpClient.get<ReservationListResponse>('/api/v1/reservations/me');
  return response.data.items;
}

export async function createReservation(payload: CreateReservationPayload) {
  const response = await httpClient.post<CreatedReservation>('/api/v1/reservations', payload);
  return response.data;
}

export async function cancelReservation(reservationId: string) {
  const response = await httpClient.post<{ id: string; status: 'CANCELLED_BY_USER' }>(`/api/v1/reservations/${encodeURIComponent(reservationId)}/cancel`);
  return response.data;
}
