import { USE_MOCK } from '@/constants/config';
import { integratorApi } from '@/services/api';
import { sourceEnvelope } from '@/services/integrator';
import { mockServer } from '@/services/mock/server';
import type { IntegratorSource } from '@/services/types';
import type { EventDetailResponse, EventsQuery, EventsResponse } from './types';

export interface CoreEvent {
  id: string | number;
  title: string;
  category?: string | null;
  description?: string | null;
  event_format?: 'in_person' | 'online';
  starts_at?: string | null;
  ends_at?: string | null;
  location?: string | null;
  facility_match?: { facility_id?: string | null } | null;
  capacity?: number;
  waitlist_enabled?: boolean;
  status?: string;
}

interface IntegratorEvents {
  integration_mode: 'real' | 'mock';
  source: IntegratorSource;
  items: CoreEvent[];
}

interface IntegratorEventDetail {
  integration_mode: 'real' | 'mock';
  source: IntegratorSource;
  event: CoreEvent | null;
}

export function mapEvent(raw: CoreEvent) {
  return {
    id: String(raw.id),
    title: raw.title,
    category: raw.category ?? 'Lainnya',
    category_label: raw.category ?? 'Lainnya',
    start_at: raw.starts_at ?? null,
    end_at: raw.ends_at ?? null,
    location_name: raw.location ?? 'Lokasi belum ditentukan',
    summary: raw.description ?? 'Informasi lebih lanjut tersedia di LocalLoop.',
    description: raw.description ?? null,
    facility_id: raw.facility_match?.facility_id,
  };
}

function dateRange(filter: EventsQuery['date']) {
  if (!filter || filter === 'all') return {};
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  if (filter === 'today') end.setDate(end.getDate() + 1);
  if (filter === 'week') end.setDate(end.getDate() + 7);
  if (filter === 'weekend') {
    const daysUntilSaturday = (6 - start.getDay() + 7) % 7;
    start.setDate(start.getDate() + daysUntilSaturday);
    end.setTime(start.getTime());
    end.setDate(end.getDate() + 2);
  }
  return { starts_from: start.toISOString(), starts_before: end.toISOString() };
}

/** GET /api/v1/events with only LocalLoop-supported filters. */
export function getEvents(query: EventsQuery = {}, signal?: AbortSignal): Promise<EventsResponse> {
  if (USE_MOCK) return mockServer.events(query);
  return integratorApi.get<IntegratorEvents>('/api/v1/events', {
    query: { category: query.category ?? undefined, ...dateRange(query.date) },
    auth: false,
    signal,
  }).then((response) => {
    const items = response.items.map(mapEvent);
    const categories = [...new Set(response.items.map((event) => event.category).filter((value): value is string => Boolean(value)))]
      .map((key) => ({ key, label: key }));
    return {
      ...sourceEnvelope('LocalLoop', response.source, {
        items,
        page: 1,
        page_size: items.length,
        total: items.length,
        next_page: null,
        categories,
      }, response.integration_mode),
    };
  });
}

/** GET /api/v1/events/{event_id} */
export function getEvent(id: string, signal?: AbortSignal): Promise<EventDetailResponse> {
  if (USE_MOCK) return mockServer.event(id);
  return integratorApi.get<IntegratorEventDetail>(`/api/v1/events/${encodeURIComponent(id)}`, { auth: false, signal }).then((response) =>
    sourceEnvelope('LocalLoop', response.source, response.event ? mapEvent(response.event) : null, response.integration_mode),
  );
}
