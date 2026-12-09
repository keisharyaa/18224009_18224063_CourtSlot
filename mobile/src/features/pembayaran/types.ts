export type PaymentStatus = 'PENDING_PAYMENT' | 'PAID' | 'EXPIRED_UNPAID' | 'CANCELLED';

export interface PaymentLine {
  label: string;
  amount: number;
}

export interface PaymentHold {
  id: string;
  reservation_id: string | number;
  status: PaymentStatus;
  amount: number;
  currency: 'IDR';
  lines: PaymentLine[];
  simulation_code: string;
  hold_seconds: number;
  expires_at: string;
  server_time: string;
}

export interface PaymentConfirmResult {
  payment_id: string;
  reservation_id: string | number;
  status: PaymentStatus;
  reservation_status: 'CONFIRMED' | 'CANCELLED_BY_USER' | 'EXPIRED_UNPAID' | 'PENDING_PAYMENT';
  paid_at?: string | null;
}
