export type FacilityType = 'lapangan' | 'perpustakaan' | 'taman' | 'gedung';

export type AvailabilityHint = 'available' | 'almost_full' | 'full' | 'closed';

export interface Facility {
  id: string | number;
  name: string;
  type: FacilityType;
  agency: string;
  address: string;
  distance_km?: number | null;
  is_open: boolean;
  open_hours?: string | null;
  booking_mode?: 'slot' | 'capacity';
  availability_hint?: AvailabilityHint | null;
  image_url?: string | null;
}

export interface Unit {
  id: string | number;
  facility_id: string | number;
  name: string;
  booking_mode: 'slot' | 'capacity';
  capacity: number;
  max_participants?: number | null;
  slot_minutes: number;
  max_consecutive_slots?: number | null;
  price: number;
  fee_basis?: 'FREE' | 'PER_SLOT' | 'PER_PERSON';
  description?: string | null;
}

export interface FacilityDetail extends Facility {
  units: Unit[];
  rules: string[];
}

export type SlotStatus = 'available' | 'limited' | 'booked' | 'closed' | 'unavailable';

export interface Slot {
  id: string;
  start: string;
  end: string;
  status: SlotStatus;
  remaining?: number | null;
  capacity?: number | null;
  bookable?: boolean;
  reason?: string | null;
}

export interface SlotsResponse {
  unit_id: string | number;
  date: string;
  slots: Slot[];
}

export interface FacilityQuery {
  q?: string;
  type?: FacilityType | 'all';
}
