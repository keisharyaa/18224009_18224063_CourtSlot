export type Reservation = {
  id: string;
  unit_id: string;
  facility_name: string;
  start: string;
  end: string;
  status: 'CONFIRMED' | 'CANCELLED_BY_USER';
};

export type ReservationListResponse = { items: Reservation[] };

export type CreateReservationPayload = { unit_id: string; start: string };
export type CreatedReservation = { id: string; unit_id: string; start: string; end: string; status: 'CONFIRMED' };
