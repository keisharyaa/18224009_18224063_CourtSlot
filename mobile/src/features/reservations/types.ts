export type Reservation = {
  id: string;
  unit_id: string;
  facility_name: string;
  start: string;
  end: string;
  status: 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED_BY_USER' | 'CANCELLED_BY_STAFF' | 'CANCELLED_BY_CLOSURE' | 'PENDING_PAYMENT' | 'EXPIRED_UNPAID';
  slot_count?: number;
  party_size?: number;
  total_fee?: number;
  refund_required?: boolean;
  source?: 'APP' | 'STAFF';
  reschedule_count?: number;
  reschedules_remaining?: number;
};

export type ReservationListResponse = { items: Reservation[] };

export type CreateReservationPayload = { unit_id: string; start: string; slot_count?: number; party_size?: number };
export type CreatedReservation = {
  id: string;
  unit_id: string;
  start: string;
  end: string;
  status: 'CONFIRMED' | 'PENDING_PAYMENT';
  slot_count?: number;
  party_size?: number;
  total_fee?: number;
  payment?: { id: string; status: 'PENDING'; channel: 'SANDBOX'; reference_code: string; expires_at: string } | null;
};

export type ReservationPayment = {
  id: string;
  reservation_id: string;
  amount: number;
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'FAILED' | 'CANCELLED';
  channel: 'SANDBOX';
  reference_code: string;
  created_at: string;
  expires_at: string;
  paid_at: string | null;
  reservation_status: Reservation['status'];
  label: 'Mode simulasi, tidak ada uang yang diproses';
};

export type PaymentConfirmation = {
  payment_id: string;
  status: 'PAID';
  reservation_id: string;
  reservation_status: 'CONFIRMED';
  amount: number;
  label: 'Mode simulasi, tidak ada uang yang diproses';
};
