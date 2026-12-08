import { USE_MOCK } from '@/constants/config';
import { coreSystemApi, integratorApi } from '@/services/api';
import { getReservation } from '@/features/reservasi/api';
import { mapEvent, type CoreEvent } from '@/features/acara/api';
import { mapEnvironmentPayload } from '@/features/lingkungan/api';
import { sourceEnvelope } from '@/services/integrator';
import { mockServer } from '@/services/mock/server';
import type { IntegratorSource } from '@/services/types';
import type { VisitPlan } from './types';

interface IntegratorVisitPlan {
  integration_mode: 'real' | 'mock';
  window: { start: string; end: string };
  sources: { aeriva: IntegratorSource; localloop: IntegratorSource };
  environment: Parameters<typeof mapEnvironmentPayload>[0]['environment'];
  events: { items: CoreEvent[] };
}

async function getVisitPlanFromIntegrator(reservationId: string | number, signal?: AbortSignal): Promise<VisitPlan> {
  const reservation = await getReservation(reservationId, signal);
  const start = reservation.start_at ?? `${reservation.date}T${reservation.start_time}:00+07:00`;
  const end = reservation.end_at ?? `${reservation.date}T${reservation.end_time}:00+07:00`;
  const payload = await integratorApi.get<IntegratorVisitPlan>('/api/v1/visit-plan', {
    query: {
      start,
      end,
      facility_id: reservation.facility_id ? String(reservation.facility_id) : undefined,
      unit_id: String(reservation.unit_id),
    },
    auth: false,
    signal,
  });
  const environment = mapEnvironmentPayload(payload);
  const events = sourceEnvelope('LocalLoop', payload.sources.localloop, payload.events.items.map(mapEvent), payload.integration_mode);
  return {
    reservation_id: reservation.id,
    facility_name: reservation.facility_name,
    unit_name: reservation.unit_name ?? 'Unit reservasi',
    date: reservation.date,
    start_time: reservation.start_time,
    end_time: reservation.end_time,
    environment,
    events,
    generated_at: payload.window.end,
  };
}

/** GET /api/v1/visit-plan, scoped to the reservation window and CourtSlot facility/unit. */
export function getVisitPlan(reservationId: string | number, signal?: AbortSignal): Promise<VisitPlan> {
  if (USE_MOCK) return mockServer.visitPlan(reservationId);
  return getVisitPlanFromIntegrator(reservationId, signal);
}

/** GET /api/health — dipakai layar Status Layanan. */
export function getHealth(signal?: AbortSignal): Promise<{ status: string; services?: Record<string, 'ok' | 'degraded' | 'down'> }> {
  if (USE_MOCK) return mockServer.health();
  return coreSystemApi.get('/api/health', { auth: false, signal });
}
