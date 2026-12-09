import type { SourceEnvelope } from '@/services/types';

/** Tingkat kewaspadaan AERIVA. ASUMSI: dikirim sebagai enum string ini. */
export type AlertLevel = 'GOOD' | 'MODERATE' | 'CAUTION' | 'HIGH_CAUTION';

export interface EnvIndicators {
  aqi?: number | null;
  aqi_label?: string | null; // "Sedang"
  temperature_c?: number | null;
  uv_index?: number | null;
  weather_label?: string | null; // "Berawan"
  weather_icon?: 'sun' | 'cloud' | 'cloud-rain' | 'cloud-lightning' | 'wind' | null;
  rain_probability?: number | null; // 0-100
}

export interface EnvPeriod {
  key: string; // "pagi"
  label: string; // "Pagi"
  start: string; // "06:00"
  end: string; // "10:00"
  level: AlertLevel;
  indicators: EnvIndicators;
  note?: string | null;
}

export interface TimeRecommendation {
  start: string;
  end: string;
  level: AlertLevel;
  reason: string;
}

export interface AerivaSummary {
  area_name: string;
  level: AlertLevel;
  headline: string; // "Udara sedang, UV tinggi siang hari"
  main_indicator: { label: string; value: string }; // {label:"Kualitas udara", value:"AQI 68"}
  recommended_time?: TimeRecommendation | null;
}

export interface EnvironmentForecast {
  area_name: string;
  date: string;
  level: AlertLevel;
  headline: string;
  indicators: EnvIndicators;
  periods: EnvPeriod[];
  recommendations: TimeRecommendation[];
}

/** Mapped from Integrator GET /api/v1/home or GET /api/v1/visit-plan. */
export type EnvironmentResponse = SourceEnvelope<EnvironmentForecast>;
