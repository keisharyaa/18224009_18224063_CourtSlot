import { USE_MOCK } from '@/constants/config';
import { integratorApi } from '@/services/api';
import { sourceEnvelope } from '@/services/integrator';
import { mockServer } from '@/services/mock/server';
import type { IntegratorSource } from '@/services/types';
import type { AlertLevel, EnvironmentResponse } from './types';

interface AerivaIndicator {
  type: string;
  value: number | null;
  status: 'available' | 'unavailable';
}

interface AerivaPeriod {
  start: string;
  end: string;
  assessment_status: 'available' | 'insufficient_data';
  caution_level: string | null;
  indicators: AerivaIndicator[];
}

interface AerivaAssessment {
  data_status: 'available' | 'partial' | 'unavailable';
  generated_at?: string;
  periods: AerivaPeriod[];
}

interface AerivaRecommendations {
  status: 'available' | 'insufficient_data';
  recommended_period?: { start: string; end: string; caution_level: string } | null;
  reasons?: string[];
  message?: string;
}

interface IntegratorEnvironment {
  location?: { selected_from?: string };
  assessment?: AerivaAssessment | null;
  recommendations?: AerivaRecommendations | null;
}

interface IntegratorPayload {
  integration_mode: 'real' | 'mock';
  city?: string;
  window?: { start: string; end: string };
  sources: { aeriva: IntegratorSource };
  environment: IntegratorEnvironment | null;
}

function alertLevel(value: string | null | undefined): AlertLevel | null {
  if (value === 'good') return 'GOOD';
  if (value === 'moderate') return 'MODERATE';
  if (value === 'caution') return 'CAUTION';
  if (value === 'high_caution') return 'HIGH_CAUTION';
  return null;
}

function localTime(value: string): string {
  return new Date(value).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false });
}

function mapIndicators(items: AerivaIndicator[]) {
   const value = (types: string[]) =>
    items.find(
      (item) =>
        types.includes(item.type) &&
        item.status === 'available'
    )?.value ?? null;

  return {
    aqi: value([
      'us_aqi',
      'aqi',
      'air_quality_index',
    ]),

    temperature_c: value([
      'temperature',
    ]),

    uv_index: value([
      'uv_index',
    ]),

    rain_probability: value([
      'precipitation_probability',
    ]),
  };
}

export function mapEnvironmentPayload(
  payload: IntegratorPayload,
  environment: IntegratorEnvironment | null = payload.environment,
): EnvironmentResponse {
  const source = payload.sources.aeriva;
  const assessment = environment?.assessment;
  const recommendations = environment?.recommendations;
  const periods = (assessment?.periods ?? []).flatMap((period) => {
    const level = period.assessment_status === 'available' ? alertLevel(period.caution_level) : null;
    if (!level) return [];
    return [{
      key: period.start,
      label: localTime(period.start),
      start: localTime(period.start),
      end: localTime(period.end),
      level,
      indicators: mapIndicators(period.indicators),
    }];
  });
  const recommended = recommendations?.status === 'available' && recommendations.recommended_period
    ? recommendations.recommended_period
    : null;
  const recommendedLevel = alertLevel(recommended?.caution_level);
  const mappedRecommendation = recommended && recommendedLevel
    ? {
        start: localTime(recommended.start),
        end: localTime(recommended.end),
        level: recommendedLevel,
        reason: recommendations?.reasons?.join(' ') || recommendations?.message || 'Waktu rekomendasi AERIVA.',
      }
    : null;
  const firstPeriod = assessment?.periods.find((period) => period.assessment_status === 'available' && alertLevel(period.caution_level));
  const indicators = firstPeriod ? mapIndicators(firstPeriod.indicators) : {};
  const level = alertLevel(firstPeriod?.caution_level);
  const areaName = environment?.location?.selected_from === 'pilot_city_reference'
    ? `${payload.city ?? 'Kota pilot'} (titik representatif)`
    : environment?.location?.selected_from === 'selected_courtslot_facility'
      ? 'Fasilitas terpilih'
      : payload.city ?? 'Lokasi terpilih';
  const environmentIsUsable = source.status === 'ok' || source.status === 'stale';
  const data = environmentIsUsable && level && assessment?.data_status !== 'unavailable'
    ? {
        area_name: areaName,
        date: payload.window?.start.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
        level,
        headline: recommendations?.message ?? 'Penilaian lingkungan tersedia untuk periode ini.',
        indicators,
        periods,
        recommendations: mappedRecommendation ? [mappedRecommendation] : [],
      }
    : null;
  const effectiveSource = data || source.status === 'not_covered'
    ? source
    : { ...source, status: 'unavailable' as const, message: source.message ?? 'Data lingkungan belum cukup untuk menilai kondisi.' };
  return sourceEnvelope('AERIVA', effectiveSource, data, payload.integration_mode);
}

function dayWindow(date: string) {
  const start = new Date(`${date}T00:00:00+07:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

/** Uses the integrator's city summary or its read-only visit-plan contract. */
export async function getEnvironmentForecast(date?: string, signal?: AbortSignal, facilityId?: string | number): Promise<EnvironmentResponse> {
  if (USE_MOCK) return mockServer.environment(date);
  const today = new Date().toISOString().slice(0, 10);
  if (!facilityId && (!date || date === today)) {
    const payload = await integratorApi.get<IntegratorPayload>('/api/v1/home', { auth: false, signal });
    return mapEnvironmentPayload(payload);
  }
  const targetDate = date ?? today;
  const payload = await integratorApi.get<IntegratorPayload>('/api/v1/visit-plan', {
    query: { ...dayWindow(targetDate), facility_id: facilityId === undefined ? undefined : String(facilityId) },
    auth: false,
    signal,
  });
  return mapEnvironmentPayload(payload);
}

export const ALERT_LABEL: Record<AlertLevel, string> = {
  GOOD: 'Baik',
  MODERATE: 'Sedang',
  CAUTION: 'Waspada',
  HIGH_CAUTION: 'Sangat Waspada',
};

export const ALERT_ADVICE: Record<AlertLevel, string> = {
  GOOD: 'Aman untuk aktivitas luar ruang.',
  MODERATE: 'Umumnya aman. Kelompok sensitif kurangi aktivitas berat.',
  CAUTION: 'Batasi aktivitas luar ruang yang lama, gunakan pelindung.',
  HIGH_CAUTION: 'Hindari aktivitas luar ruang. Pilih fasilitas dalam ruang.',
};
