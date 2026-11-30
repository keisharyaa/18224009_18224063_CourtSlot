import { httpClient } from '@/services/http/client';
import type { FacilityDetail, FacilityListResponse, SlotListResponse } from './types';

export async function getFacilities() {
  const response = await httpClient.get<FacilityListResponse>('/api/v1/facilities');
  return response.data.items;
}

export async function getFacility(facilityId: string) {
  const response = await httpClient.get<FacilityDetail>(`/api/v1/facilities/${encodeURIComponent(facilityId)}`);
  return response.data;
}

export async function getUnitSlots(unitId: string, date: string) {
  const response = await httpClient.get<SlotListResponse>(`/api/v1/units/${encodeURIComponent(unitId)}/slots`, { params: { date } });
  return response.data.items;
}
