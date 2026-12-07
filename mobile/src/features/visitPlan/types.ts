export type SourceState = {
  status: 'ok' | 'stale' | 'unavailable' | 'not_covered';
  cached: boolean;
  stale: boolean;
  updated_at: string | null;
  error_code: string | null;
  message: string | null;
};

export type VisitFacility = {
  id: string;
  name: string;
  type: string;
  address: string;
  location: { lat: number; lon: number } | null;
  status: 'open' | 'closed';
};

export type VisitSlot = {
  unit_id: string;
  start: string;
  end: string;
  status: 'available' | 'full' | 'closed';
  remaining_capacity: number;
};

export type PublicEvent = {
  id: number;
  title: string;
  description?: string | null;
  event_format?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  location?: string | null;
  status?: string;
  location_context?: string;
  facility_match?: { facility_id: string; label: string };
};

export type VisitPlan = {
  window: { start: string; end: string };
  sources: { courtslot: SourceState; aeriva: SourceState; localloop: SourceState };
  facilities: { items: VisitFacility[]; selected: VisitFacility | null };
  availability: { facility_id: string; slots: VisitSlot[]; updated_at: string } | null;
  environment: {
    location: { lat: number; lon: number; selected_from: string };
    assessment: { data_status?: string; periods?: Array<{ start?: string; end?: string; assessment_status?: string; caution_level?: string | null }> } | null;
    recommendations: { status?: string; message?: string; recommended_period?: { start?: string; end?: string; caution_level?: string } | null } | null;
  } | null;
  events: { items: PublicEvent[]; selected: PublicEvent | null };
};

export type VisitPlanQuery = {
  date: string;
  city?: string;
  eventLocation?: string;
  facilityId?: string;
  eventId?: number;
  lat?: string;
  lon?: string;
};
