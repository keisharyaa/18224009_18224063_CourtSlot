import { useMutation, useQuery } from '@tanstack/react-query';
import { cancelReservation, confirmSandboxPayment, createReservation, getMyReservations, getReservationPayment } from './reservationService';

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

export function useReservationPayment(reservationId: string) {
  return useQuery({
    queryKey: [...reservationKeys.mine, 'payment', reservationId],
    queryFn: () => getReservationPayment(reservationId),
    enabled: Boolean(reservationId),
    staleTime: 0,
    refetchInterval: (query) => query.state.data?.status === 'PENDING' ? 5_000 : false,
  });
}

export function useConfirmSandboxPayment() {
  return useMutation({ mutationFn: confirmSandboxPayment });
}
