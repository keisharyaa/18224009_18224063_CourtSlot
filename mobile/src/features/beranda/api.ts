import { USE_MOCK } from '@/constants/config';
import { integratorApi } from '@/services/api';
import { mapEvent, type CoreEvent } from '@/features/acara/api';
import { mapEnvironmentPayload } from '@/features/lingkungan/api';
import { sourceEnvelope } from '@/services/integrator';
import { mockServer } from '@/services/mock/server';
import type { IntegratorSource } from '@/services/types';
import type { HomeSummary } from './types';
import type { AerivaSummary } from '@/features/lingkungan/types';

interface IntegratorHome {
  integration_mode: 'real' | 'mock';
  city: string;
  window: { start: string; end: string };
  sources: {
    aeriva: IntegratorSource;
    localloop: IntegratorSource;
  };
  environment: Parameters<typeof mapEnvironmentPayload>[0]['environment'];
  events: CoreEvent[];
}

function mapAerivaSummary(payload: IntegratorHome): HomeSummary['aeriva'] {
  const envelope = mapEnvironmentPayload(payload);
  const forecast = envelope.data;
  if (!forecast) return { ...envelope, data: null };
  const aqi = forecast.indicators.aqi;
  const temperature = forecast.indicators.temperature_c;
  const uv = forecast.indicators.uv_index;
  const indicator = aqi != null
    ? { label: 'Kualitas udara', value: `AQI ${aqi}` }
    : temperature != null
      ? { label: 'Suhu', value: `${temperature}°C` }
      : uv != null
        ? { label: 'Indeks UV', value: String(uv) }
        : { label: 'Penilaian', value: 'Tersedia' };
  const data: AerivaSummary = {
    area_name: forecast.area_name,
    level: forecast.level,
    headline: forecast.headline,
    main_indicator: indicator,
    recommended_time: forecast.recommendations[0] ?? null,
  };
  return sourceEnvelope('AERIVA', payload.sources.aeriva, data, payload.integration_mode);
}

/** GET /api/v1/home */
export function getHomeSummary(signal?: AbortSignal): Promise<HomeSummary> {
  if (USE_MOCK) return mockServer.homeSummary();
  return integratorApi.get<IntegratorHome>('/api/v1/home', { auth: false, signal }).then((payload) => ({
    aeriva: mapAerivaSummary(payload),
    localloop: sourceEnvelope('LocalLoop', payload.sources.localloop, { items: payload.events.map(mapEvent) }, payload.integration_mode),
    generated_at: payload.window.end,
    city: payload.city,
    integration_mode: payload.integration_mode,
  }));
}
