import type { SourceEnvelope } from '@/services/types';
import type { EnvironmentForecast } from '@/features/lingkungan/types';
import type { PublicEvent } from '@/features/acara/types';

export interface VisitPlan {
  reservation_id: string | number;
  facility_name: string;
  unit_name: string;
  date: string;
  start_time: string;
  end_time: string;
  environment: SourceEnvelope<EnvironmentForecast>;
  events: SourceEnvelope<PublicEvent[]>;
  generated_at: string;
}
