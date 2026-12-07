import axios from 'axios';
import { INTEGRATOR_BASE_URL } from '@/constants/visitPlanConfig';
import type { VisitPlan, VisitPlanQuery } from './types';

const visitPlanClient = axios.create({
  baseURL: INTEGRATOR_BASE_URL,
  headers: { Accept: 'application/json' },
  timeout: 25_000,
});

function windowForDate(date: string) {
  const start = new Date(`${date}T00:00:00+07:00`);
  const end = new Date(`${date}T00:00:00+07:00`);
  end.setUTCDate(end.getUTCDate() + 1);
  return { start: start.toISOString(), end: end.toISOString() };
}

export async function getVisitPlan(query: VisitPlanQuery): Promise<VisitPlan> {
  const window = windowForDate(query.date);
  const response = await visitPlanClient.get<VisitPlan>('/api/v1/visit-plan', {
    params: {
      ...window,
      city: query.city?.trim() || undefined,
      event_location: query.eventLocation?.trim() || undefined,
      facility_id: query.facilityId || undefined,
      event_id: query.eventId,
      lat: query.lat?.trim() || undefined,
      lon: query.lon?.trim() || undefined,
    },
  });
  return response.data;
}

export function getVisitPlanError(error: unknown) {
  if (axios.isAxiosError(error) && !error.response) {
    return 'Layanan Rencana Kunjungan belum dapat dijangkau. Jelajah fasilitas dan booking Core tetap tersedia di tab Jelajah.';
  }
  return 'Rencana Kunjungan belum dapat dimuat. Booking tetap dapat dilakukan melalui alur CourtSlot biasa.';
}
