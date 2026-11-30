import { useQuery } from '@tanstack/react-query';
import { getFacilities, getFacility, getUnitSlots } from './facilityService';

export const facilityKeys = {
  all: ['facilities'] as const,
  detail: (facilityId: string) => ['facilities', facilityId] as const,
  slots: (unitId: string, date: string) => ['unit-slots', unitId, date] as const,
};

export function useFacilities() {
  return useQuery({ queryKey: facilityKeys.all, queryFn: getFacilities, staleTime: 30_000 });
}

export function useFacility(facilityId: string) {
  return useQuery({ queryKey: facilityKeys.detail(facilityId), queryFn: () => getFacility(facilityId), enabled: Boolean(facilityId) });
}

export function useUnitSlots(unitId: string, date: string) {
  return useQuery({ queryKey: facilityKeys.slots(unitId, date), queryFn: () => getUnitSlots(unitId, date), enabled: Boolean(unitId && date), staleTime: 10_000 });
}
