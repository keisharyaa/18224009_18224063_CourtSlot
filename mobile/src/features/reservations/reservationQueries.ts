import { useMutation, useQuery } from '@tanstack/react-query';
import { cancelReservation, createReservation, getMyReservations } from './reservationService';

export const reservationKeys = { mine: ['reservations', 'me'] as const };

export function useMyReservations() {
  return useQuery({ queryKey: reservationKeys.mine, queryFn: getMyReservations, staleTime: 15_000 });
}

export function useCreateReservation() {
  return useMutation({ mutationFn: createReservation });
}

export function useCancelReservation() {
  return useMutation({ mutationFn: cancelReservation });
}
