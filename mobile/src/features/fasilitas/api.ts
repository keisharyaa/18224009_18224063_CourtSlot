import { USE_MOCK } from '@/constants/config';
import { coreApi } from '@/services/api';
import { mockServer } from '@/services/mock/server';
import type { Facility, FacilityDetail, FacilityQuery, FacilityType, SlotsResponse } from './types';

interface CoreFacility {
  id: string;
  name: string;
  type: string;
  address: string;
  status: 'open' | 'closed';
  agency?: string;
  image_url?: string | null;
  operating_hours?: Record<string, { opens?: string; closes?: string }>;
  units?: Array<{
    id: string;
    facility_id: string;
    name: string;
    slot_minutes: number;
    booking_model: 'EXCLUSIVE_SLOT' | 'CAPACITY_BASED';
    capacity: number;
    description?: string | null;
    max_slots_per_reservation?: number | null;
    max_participants?: number | null;
    fee_amount: number;
    fee_basis: 'FREE' | 'PER_SLOT' | 'PER_PERSON';
  }>;
}

interface CoreSlotsResponse {
  items: Array<{
    start: string;
    end: string;
    status: 'available' | 'full' | 'closed';
    remaining_capacity: number;
    bookable: boolean;
    reason: string | null;
  }>;
}

function mapType(type: string): FacilityType {
  if (type === 'sports_field') return 'lapangan';
  if (type === 'library') return 'perpustakaan';
  if (type === 'park') return 'taman';
  return 'gedung';
}

function mapFacility(raw: CoreFacility): Facility {
  const hours = Object.values(raw.operating_hours ?? {}).find((entry) => entry.opens && entry.closes);
  return {
    id: raw.id,
    name: raw.name,
    type: mapType(raw.type),
    agency: raw.agency ?? 'Pemerintah Kota',
    address: raw.address,
    is_open: raw.status === 'open',
    open_hours: hours ? `${hours.opens}–${hours.closes}` : null,
    image_url: raw.image_url ?? null,
  };
}

function mapUnit(raw: NonNullable<CoreFacility['units']>[number]) {
  return {
    id: raw.id,
    facility_id: raw.facility_id,
    name: raw.name,
    booking_mode: raw.booking_model === 'CAPACITY_BASED' ? 'capacity' as const : 'slot' as const,
    capacity: raw.capacity,
    max_participants: raw.max_participants ?? raw.capacity,
    slot_minutes: raw.slot_minutes,
    max_consecutive_slots: raw.max_slots_per_reservation ?? 1,
    price: raw.fee_amount,
    fee_basis: raw.fee_basis,
    description: raw.description ?? null,
  };
}

/** GET /api/v1/facilities returns {items}; search and type filters are local-only. */
export function getFacilities(query: FacilityQuery = {}, signal?: AbortSignal): Promise<Facility[]> {
  if (USE_MOCK) return mockServer.facilities(query);
  return coreApi.get<{ items: CoreFacility[] }>('/facilities', { auth: false, signal }).then(({ items }) => {
    const text = query.q?.trim().toLocaleLowerCase();
    return items
      .map(mapFacility)
      .filter((facility) => !text || `${facility.name} ${facility.address} ${facility.agency}`.toLocaleLowerCase().includes(text))
      .filter((facility) => !query.type || query.type === 'all' || facility.type === query.type);
  });
}

/** GET /api/v1/facilities/{facility_id} */
export function getFacility(id: string | number, signal?: AbortSignal): Promise<FacilityDetail> {
  if (USE_MOCK) return mockServer.facility(id);
  return coreApi.get<CoreFacility>(`/facilities/${encodeURIComponent(String(id))}`, { auth: false, signal }).then((raw) => {
    const units = raw.units ?? [];
    const rules = [...new Set(units.flatMap((unit) => [
      unit.max_slots_per_reservation
        ? `${unit.name}: maksimal ${unit.max_slots_per_reservation} slot berurutan per reservasi.`
        : null,
      unit.max_participants
        ? `${unit.name}: maksimal ${unit.max_participants} peserta per reservasi.`
        : null,
    ].filter((rule): rule is string => rule !== null)))];
    return {
      ...mapFacility(raw),
      units: units.map(mapUnit),
      rules,
    };
  });
}

/** GET /api/v1/units/{unit_id}/slots?date=YYYY-MM-DD */
export function getSlots(unitId: string | number, date: string, signal?: AbortSignal): Promise<SlotsResponse> {
  if (USE_MOCK) return mockServer.slots(unitId, date);
  return coreApi.get<CoreSlotsResponse>(`/units/${encodeURIComponent(String(unitId))}/slots`, { query: { date }, auth: false, signal }).then(({ items }) => ({
    unit_id: unitId,
    date,
    slots: items.map((item) => ({
      id: item.start,
      start: item.start,
      end: item.end,
      status: item.status === 'full'
        ? 'booked'
        : item.status === 'available' && !item.bookable
          ? 'unavailable'
          : item.status,
      remaining: item.remaining_capacity,
      bookable: item.bookable,
      reason: item.reason,
    })),
  }));
}

export const FACILITY_TYPE_LABEL: Record<FacilityType, string> = {
  lapangan: 'Lapangan',
  perpustakaan: 'Perpustakaan',
  taman: 'Taman',
  gedung: 'Gedung',
};
