export type Reservation = {
  id: string;
  unit_id: string;
  facility_name: string;
  start: string;
  end: string;
  status: 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED_BY_USER' | 'CANCELLED_BY_STAFF' | 'CANCELLED_BY_CLOSURE' | 'PENDING_PAYMENT' | 'EXPIRED_UNPAID';
  slot_count?: number;
  party_size?: number;
  source?: 'APP' | 'STAFF';
  reschedule_count?: number;
  reschedules_remaining?: number;
};

export type ReservationListResponse = { items: Reservation[] };

export type CreateReservationPayload = { unit_id: string; start: string; slot_count?: number; party_size?: number };
export type CreatedReservation = { id: string; unit_id: string; start: string; end: string; status: 'CONFIRMED'; slot_count?: number; party_size?: number };
