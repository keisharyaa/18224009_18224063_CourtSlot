import type { SourceEnvelope } from '@/services/types';
import type { PublicEvent } from '@/features/acara/types';
import type { AerivaSummary } from '@/features/lingkungan/types';

export interface HomeSummary {
  aeriva: SourceEnvelope<AerivaSummary>;
  localloop: SourceEnvelope<{ items: PublicEvent[] }>;
  generated_at: string;
  city?: string;
  integration_mode?: 'real' | 'mock';
}
