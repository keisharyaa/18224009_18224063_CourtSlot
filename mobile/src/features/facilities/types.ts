export type Facility = {
  id: string;
  name: string;
  type: string;
  address: string;
  location: { lat: number; lon: number } | null;
  status: 'open' | 'closed';
  detail_url: string | null;
  updated_at: string;
};

export type BookableUnit = { id: string; name: string; slot_minutes: number };
export type FacilityDetail = Facility & { units: BookableUnit[] };
export type FacilityListResponse = { items: Facility[] };

export type FacilitySlot = {
  start: string;
  end: string;
  status: 'available' | 'full' | 'closed';
};
export type SlotListResponse = { items: FacilitySlot[] };
