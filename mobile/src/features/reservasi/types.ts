export type ReservationStatus = 'CONFIRMED' | 'PENDING_PAYMENT' | 'EXPIRED_UNPAID' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';

export interface Reservation {
  id: string | number;
  code?: string;
  facility_id?: string | number;
  facility_name: string;
  unit_id: string | number;
  unit_name?: string;
  date: string;
  start_at?: string;
  end_at?: string;
  start_time: string;
  end_time: string;
  participants: number;
  status: ReservationStatus;
  total_price: number;
  refund_required?: boolean;
  created_at: string;
  check_in_token?: string | null;
  payment_expires_at?: string | null;
  cancel_free_until?: string | null;
}

export interface CreateReservationInput {
  unit_id: string | number;
  start: string;
  slot_count: number;
  party_size: number;
  date?: string;
  facility_id?: string | number;
  facility_name?: string;
  unit_name?: string;
}

export interface CancelReservationInput {
  reason?: string | null;
}

export interface MyQuota {
  week_start: string;
  categories: Array<{
    category: 'OLAHRAGA' | 'TAMAN_GEDUNG' | 'RUANG_BACA';
    used: number;
    limit: number | null;
    remaining: number | null;
  }>;
}

export const ACTIVE_STATUSES: ReservationStatus[] = ['CONFIRMED', 'PENDING_PAYMENT'];
