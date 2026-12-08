import type { FacilityType } from '@/features/fasilitas/types';
import { addDays, parseISODate } from '@/utils/format';
import type { Reservation } from './types';

export const QUOTA_GROUPS: Array<{ key: string; label: string; types: FacilityType[]; max: number }> = [
  { key: 'olahraga', label: 'Olahraga', types: ['lapangan'], max: 2 },
  { key: 'taman', label: 'Taman & Gedung', types: ['taman', 'gedung'], max: 2 },
  { key: 'baca', label: 'Ruang baca', types: ['perpustakaan'], max: 2 },
];

export function computeQuota(list: Reservation[], typeById: Map<string | number, FacilityType>) {
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const weekEnd = addDays(weekStart, 7);
  const active = list.filter((r) => {
    const start = parseISODate(r.date);
    return (r.status === 'CONFIRMED' || r.status === 'PENDING_PAYMENT') && start >= weekStart && start < weekEnd;
  });
  return {
    week_start: weekStart,
    rows: QUOTA_GROUPS.map((q) => ({
      ...q,
      used: active.filter((r) => q.types.includes(r.facility_id === undefined ? 'taman' : typeById.get(r.facility_id) ?? 'taman')).length,
    })),
  };
}

export function quotaGroupFor(type: FacilityType) {
  return QUOTA_GROUPS.find((g) => g.types.includes(type)) ?? QUOTA_GROUPS[1];
}
