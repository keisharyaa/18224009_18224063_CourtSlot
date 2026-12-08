import type { IntegratorSource, SourceEnvelope } from './types';

export function sourceEnvelope<T>(
  sourceName: string,
  source: IntegratorSource | undefined,
  data: T | null,
  integrationMode?: 'real' | 'mock',
): SourceEnvelope<T> {
  const stale = source?.stale === true || source?.status === 'stale';
  const status = source?.status === 'not_covered'
    ? 'not_covered'
    : source?.status === 'ok' || stale
      ? 'available'
      : 'error';
  return {
    status,
    source: stale ? `${sourceName} (data tersimpan)` : integrationMode === 'mock' ? `${sourceName} (fixture)` : sourceName,
    data: status === 'available' ? data : null,
    message: source?.message ?? null,
    updated_at: source?.updated_at ?? null,
    stale,
    cached: source?.cached ?? false,
    integration_mode: integrationMode,
  };
}
