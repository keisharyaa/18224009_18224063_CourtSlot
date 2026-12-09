import type { Paginated, SourceEnvelope } from '@/services/types';

export interface PublicEvent {
  id: string;
  title: string;
  category: string;
  category_label: string;
  start_at?: string | null;
  end_at?: string | null;
  location_name: string;
  address?: string | null;
  organizer?: string | null;
  summary: string;
  description?: string | null;
  is_free?: boolean | null;
  external_url?: string | null; // halaman acara di LocalLoop
  facility_id?: string | number | null;
}

export interface EventCategory {
  key: string;
  label: string;
}

export interface EventsPage extends Paginated<PublicEvent> {
  categories?: EventCategory[];
}

export type DateFilter = 'all' | 'today' | 'week' | 'weekend';

export interface EventsQuery {
  page?: number;
  page_size?: number;
  category?: string | null;
  date?: DateFilter;
}

/** GET /api/v1/events; the provider contract does not offer pagination. */
export type EventsResponse = SourceEnvelope<EventsPage>;
/** GET /api/v1/events/{event_id} */
export type EventDetailResponse = SourceEnvelope<PublicEvent>;
