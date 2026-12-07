export type Facility = {
  id: string;
  name: string;
  type: string;
  address: string;
  location: { lat: number; lon: number } | null;
  status: 'open' | 'closed';
  detail_url: string | null;
  updated_at: string;
  agency?: string;
  district?: string;
  contact?: string;
  description?: string;
  image_url?: string;
  operating_hours?: Record<string, { opens: string; closes: string } | null>;
};

export type BookableUnit = {
  id: string;
  name: string;
  slot_minutes: number;
  booking_model: 'EXCLUSIVE_SLOT' | 'CAPACITY_BASED';
  capacity: number;
  description?: string;
  max_participants?: number;
  max_slots_per_reservation?: number;
  max_duration_minutes?: number;
  quota_category?: 'OLAHRAGA' | 'TAMAN_GEDUNG' | 'RUANG_BACA' | null;
  fee_amount?: number;
  fee_basis?: 'FREE' | 'PER_SLOT' | 'PER_PERSON';
  fee_exemption_label?: string | null;
};
export type FacilityDetail = Facility & { units: BookableUnit[] };
export type FacilityListResponse = { items: Facility[] };

export type FacilitySlot = {
  start: string;
  end: string;
  status: 'available' | 'full' | 'closed';
  remaining_capacity?: number;
  bookable?: boolean;
  reason?: string | null;
  price_amount?: number;
  fee_basis?: 'FREE' | 'PER_SLOT' | 'PER_PERSON';
};
export type SlotListResponse = { items: FacilitySlot[] };

export type CalendarDay = {
  date: string;
  status: 'available' | 'limited' | 'full' | 'closed' | 'out_of_window';
  available_slots: number;
  total_slots: number;
  reason: string | null;
};
export type UnitCalendarResponse = { unit_id: string; month: string; days: CalendarDay[] };
