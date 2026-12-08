/**
 * "Backend" in-memory untuk USE_MOCK=true. Meniru perilaku Core API + integrator:
 * reservasi gratis langsung CONFIRMED, berbayar PENDING_PAYMENT + hold, konfirmasi idempoten,
 * hold kedaluwarsa -> EXPIRED_UNPAID, status per sumber available/not_covered/error.
 *
 * Skenario uji lewat EXPO_PUBLIC_MOCK_SCENARIO:
 *   normal | aeriva_error | aeriva_not_covered | localloop_error | localloop_empty | offline | slot_conflict
 */
import { MOCK_LATENCY_MS } from '@/constants/config';
import { ApiError } from '@/services/api';
import type { SourceEnvelope } from '@/services/types';
import type { AuthResponse, LoginInput, RegisterInput } from '@/features/auth/types';
import type { EventDetailResponse, EventsQuery, EventsResponse, PublicEvent } from '@/features/acara/types';
import type { HomeSummary } from '@/features/beranda/types';
import type { Facility, FacilityDetail, FacilityQuery, SlotsResponse } from '@/features/fasilitas/types';
import type { EnvironmentResponse } from '@/features/lingkungan/types';
import type { PaymentConfirmResult, PaymentHold } from '@/features/pembayaran/types';
import type { VisitPlan } from '@/features/rencana/types';
import type { CreateReservationInput, MyQuota, Reservation } from '@/features/reservasi/types';
import { computeQuota } from '@/features/reservasi/quota';
import { addDays, parseISODate, toISODate } from '@/utils/format';
import {
  MOCK_AERIVA_SUMMARY,
  MOCK_EVENT_CATEGORIES,
  MOCK_EVENTS,
  MOCK_FACILITIES,
  MOCK_FORECAST,
  MOCK_PASSWORD,
  MOCK_RESERVATIONS,
  MOCK_USER,
  buildMockSlots,
} from './fixtures';

type Scenario = 'normal' | 'aeriva_error' | 'aeriva_not_covered' | 'localloop_error' | 'localloop_empty' | 'offline' | 'slot_conflict';
const scenario = (process.env.EXPO_PUBLIC_MOCK_SCENARIO ?? 'normal') as Scenario;

const HOLD_SECONDS = 15 * 60;
const reservations: Reservation[] = MOCK_RESERVATIONS.map((r) => ({ ...r }));
const bookedSlotIds = new Set<string>();
const confirmedKeys = new Map<string, PaymentConfirmResult>();
const holds = new Map<string, PaymentHold>();
let nextId = 2000;

function delay<T>(value: T, ms = MOCK_LATENCY_MS): Promise<T> {
  return new Promise((resolve, reject) =>
    setTimeout(() => {
      if (scenario === 'offline') reject(new ApiError('Tidak dapat terhubung. Periksa koneksi, lalu coba lagi.', 0, 'network'));
      else resolve(value);
    }, ms),
  );
}

function fail(message: string, status: number, kind: ApiError['kind'], code?: string): Promise<never> {
  return new Promise((_, reject) => setTimeout(() => reject(new ApiError(message, status, kind, code)), MOCK_LATENCY_MS));
}

function stamp(): string {
  return new Date(Date.now() - 4 * 60 * 1000).toISOString();
}

function envelope<T>(source: string, data: T, override?: 'error' | 'not_covered'): SourceEnvelope<T> {
  if (override === 'error') return { status: 'error', source: `${source} (fixture)`, data: null, message: `${source} tidak merespons. Coba lagi nanti.`, updated_at: null, integration_mode: 'mock' };
  if (override === 'not_covered') return { status: 'not_covered', source: `${source} (fixture)`, data: null, message: `${source} belum mencakup wilayah ini.`, updated_at: null, integration_mode: 'mock' };
  return { status: 'available', source: `${source} (fixture)`, data, updated_at: stamp(), integration_mode: 'mock' };
}

const aerivaOverride = scenario === 'aeriva_error' ? 'error' : scenario === 'aeriva_not_covered' ? 'not_covered' : undefined;
const localloopOverride = scenario === 'localloop_error' ? 'error' : undefined;

function expireHolds() {
  const now = Date.now();
  for (const r of reservations) {
    if (r.status === 'PENDING_PAYMENT' && r.payment_expires_at && new Date(r.payment_expires_at).getTime() <= now) {
      r.status = 'EXPIRED_UNPAID';
      const h = holds.get(String(r.id));
      if (h) h.status = 'EXPIRED_UNPAID';
    }
  }
}

function toFacility(d: FacilityDetail): Facility {
  const { units: _u, rules: _r, ...rest } = d;
  return rest;
}

export const mockServer = {
  // ---------- auth ----------
  login(input: LoginInput): Promise<AuthResponse> {
    if (input.email.trim().toLowerCase() !== MOCK_USER.email || input.password !== MOCK_PASSWORD) {
      return fail('Email atau password salah', 401, 'unauthorized');
    }
    return delay({ access_token: 'mock.jwt.token', token_type: 'bearer', expires_in: 3600, user: MOCK_USER });
  },
  register(input: RegisterInput): Promise<AuthResponse> {
    if (input.email.trim().toLowerCase() === MOCK_USER.email) return fail('Email sudah terdaftar', 409, 'conflict');
    return delay({ access_token: 'mock.jwt.token', token_type: 'bearer', expires_in: 3600, user: { id: 99, name: input.name, email: input.email, verified: false } });
  },

  // ---------- fasilitas ----------
  facilities(query: FacilityQuery = {}): Promise<Facility[]> {
    const q = (query.q ?? '').trim().toLowerCase();
    const list = MOCK_FACILITIES.filter((f) => (query.type && query.type !== 'all' ? f.type === query.type : true)).filter((f) =>
      q ? `${f.name} ${f.address} ${f.agency}`.toLowerCase().includes(q) : true,
    );
    return delay(list.map(toFacility));
  },
  facility(id: string | number): Promise<FacilityDetail> {
    const f = MOCK_FACILITIES.find((x) => String(x.id) === String(id));
    return f ? delay(f) : fail('Fasilitas tidak ditemukan', 404, 'not_found');
  },
  slots(unitId: string | number, date: string): Promise<SlotsResponse> {
    const numericUnitId = Number(unitId);
    const unit = MOCK_FACILITIES.flatMap((f) => f.units).find((u) => String(u.id) === String(unitId));
    if (!unit) return fail('Unit tidak ditemukan', 404, 'not_found');
    const facility = MOCK_FACILITIES.find((f) => String(f.id) === String(unit.facility_id));
    const slots = buildMockSlots(numericUnitId, date, unit.slot_minutes, unit.booking_mode === 'capacity').map((s) => {
      if (facility && !facility.is_open) return { ...s, status: 'closed' as const };
      return bookedSlotIds.has(s.id) && unit.booking_mode === 'slot' ? { ...s, status: 'booked' as const } : s;
    });
    return delay({ unit_id: unitId, date, slots });
  },

  // ---------- reservasi ----------
  createReservation(input: CreateReservationInput): Promise<Reservation> {
    if (scenario === 'slot_conflict') return fail('Slot sudah terisi. Pengguna lain lebih dulu memesan.', 409, 'conflict', 'SLOT_TAKEN');
    const facility = MOCK_FACILITIES.find((f) => f.units.some((u) => String(u.id) === String(input.unit_id)));
    const unit = facility?.units.find((u) => String(u.id) === String(input.unit_id));
    if (!facility || !unit) return fail('Unit tidak ditemukan', 404, 'not_found');
    const startValue = input.start.startsWith(`${unit.id}-`) ? input.start.slice(String(unit.id).length + 1) : input.start;
    const date = startValue.includes('T') ? toISODate(new Date(startValue)) : /^\d{4}-\d{2}-\d{2}/.test(startValue) ? startValue.slice(0, 10) : input.date ?? toISODate(new Date());
    const startTime = startValue.includes('T') ? new Date(startValue).toTimeString().slice(0, 5) : /^\d{4}-\d{2}-\d{2}/.test(startValue) ? startValue.slice(11, 16) : startValue;
    const [sh, sm] = startTime.split(':').map(Number);
    const times = Array.from({ length: input.slot_count }, (_, index) => {
      const minutes = sh * 60 + sm + index * unit.slot_minutes;
      return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    });
    const slotIds = times.map((time) => `${unit.id}-${date}-${time}`);
    if (slotIds.some((id) => bookedSlotIds.has(id))) return fail('Slot sudah terisi', 409, 'conflict', 'SLOT_TAKEN');
    const endMin = sh * 60 + sm + input.slot_count * unit.slot_minutes;
    const end = `${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}`;
    const price = unit.price * input.slot_count * (unit.fee_basis === 'PER_PERSON' ? input.party_size : 1);
    const id = nextId++;
    const r: Reservation = {
      id,
      code: `RSV-${date.replace(/-/g, '')}-${String(id).slice(-4)}`,
      facility_id: facility.id,
      facility_name: facility.name,
      unit_id: unit.id,
      unit_name: unit.name,
      date,
      start_time: times[0],
      end_time: end,
      participants: input.party_size,
      status: price > 0 ? 'PENDING_PAYMENT' : 'CONFIRMED',
      total_price: price,
      created_at: new Date().toISOString(),
      check_in_token: price > 0 ? null : `CS-CHECKIN-${id}`,
      payment_expires_at: price > 0 ? new Date(Date.now() + HOLD_SECONDS * 1000).toISOString() : null,
      cancel_free_until: new Date(parseISODate(date).getTime() + (Number(times[0].slice(0, 2)) - 2) * 3600 * 1000).toISOString(),
    };
    slotIds.forEach((s) => bookedSlotIds.add(s));
    reservations.unshift(r);
    return delay(r, MOCK_LATENCY_MS + 300);
  },
  myReservations(): Promise<Reservation[]> {
    expireHolds();
    return delay(reservations.map((r) => ({ ...r })));
  },
  myQuota(): Promise<MyQuota> {
    const typeByFacility = new Map(MOCK_FACILITIES.map((facility) => [facility.id, facility.type]));
    const quota = computeQuota(reservations, typeByFacility);
    return delay({
      week_start: toISODate(quota.week_start),
      categories: quota.rows.map((row) => ({
        category: row.key === 'olahraga' ? 'OLAHRAGA' : row.key === 'baca' ? 'RUANG_BACA' : 'TAMAN_GEDUNG',
        used: row.used,
        limit: row.max,
        remaining: Math.max(0, row.max - row.used),
      })),
    });
  },
  reservation(id: string | number): Promise<Reservation> {
    expireHolds();
    const r = reservations.find((x) => String(x.id) === String(id));
    return r ? delay({ ...r }) : fail('Reservasi tidak ditemukan', 404, 'not_found');
  },
  cancelReservation(id: string | number): Promise<Reservation> {
    const r = reservations.find((x) => String(x.id) === String(id));
    if (!r) return fail('Reservasi tidak ditemukan', 404, 'not_found');
    if (r.status !== 'CONFIRMED' && r.status !== 'PENDING_PAYMENT') return fail('Reservasi ini tidak bisa dibatalkan', 409, 'conflict');
    r.status = 'CANCELLED';
    const hold = holds.get(String(r.id));
    if (hold) hold.status = 'CANCELLED';
    return delay({ ...r });
  },

  // ---------- pembayaran sandbox ----------
  payment(reservationId: string | number): Promise<PaymentHold> {
    expireHolds();
    const numericId = Number(reservationId);
    const r = reservations.find((x) => x.id === numericId);
    if (!r) return fail('Reservasi tidak ditemukan', 404, 'not_found');
    if (r.total_price <= 0) return fail('Reservasi ini gratis, tidak perlu pembayaran', 409, 'conflict');
    let hold = holds.get(String(r.id));
    if (!hold) {
      const unit = MOCK_FACILITIES.flatMap((f) => f.units).find((u) => u.id === r.unit_id);
      const qty = unit ? Math.max(1, Math.round(r.total_price / Math.max(unit.price, 1))) : 1;
      hold = {
        id: `pay-${r.id}`,
        reservation_id: r.id,
        status: r.status === 'CANCELLED'
          ? 'CANCELLED'
          : r.status === 'EXPIRED_UNPAID'
            ? 'EXPIRED_UNPAID'
            : r.status === 'PENDING_PAYMENT' ? 'PENDING_PAYMENT' : 'PAID',
        amount: r.total_price,
        currency: 'IDR',
        lines: [{ label: `${r.unit_name} × ${qty} slot`, amount: r.total_price }, { label: 'Biaya layanan', amount: 0 }],
        simulation_code: `SIM-${String(r.id).padStart(4, '0')}-${(Number(r.id) * 7919).toString(36).toUpperCase().slice(-4)}`,
        hold_seconds: HOLD_SECONDS,
        expires_at: r.payment_expires_at ?? new Date().toISOString(),
        server_time: new Date().toISOString(),
      };
      holds.set(String(r.id), hold);
    }
    if (r.status === 'CANCELLED') hold.status = 'CANCELLED';
    else if (r.status === 'EXPIRED_UNPAID') hold.status = 'EXPIRED_UNPAID';
    else if (r.status === 'PENDING_PAYMENT') hold.status = 'PENDING_PAYMENT';
    else hold.status = 'PAID';
    return delay({ ...hold, server_time: new Date().toISOString() });
  },
  confirmPayment(reservationId: string | number, code: string, idempotencyKey: string): Promise<PaymentConfirmResult> {
    const cached = confirmedKeys.get(idempotencyKey);
    if (cached) return delay(cached); // idempoten: kunci sama -> hasil sama
    expireHolds();
    const numericId = Number(reservationId);
    const r = reservations.find((x) => x.id === numericId);
    const hold = holds.get(String(numericId));
    if (!r || !hold) return fail('Data pembayaran tidak ditemukan', 404, 'not_found');
    if (r.status === 'CANCELLED') return fail('Reservasi telah dibatalkan.', 409, 'conflict', 'PAYMENT_CANCELLED');
    if (code.trim().toUpperCase() !== hold.simulation_code) return fail('Kode simulasi tidak cocok', 422, 'validation', 'INVALID_CODE');
    let result: PaymentConfirmResult;
    if (r.status === 'EXPIRED_UNPAID') {
      result = { payment_id: hold.id, reservation_id: r.id, status: 'EXPIRED_UNPAID', reservation_status: 'EXPIRED_UNPAID' };
    } else {
      r.status = 'CONFIRMED';
      r.check_in_token = `CS-CHECKIN-${r.id}`;
      hold.status = 'PAID';
      result = { payment_id: hold.id, reservation_id: r.id, status: 'PAID', reservation_status: 'CONFIRMED', paid_at: new Date().toISOString() };
    }
    confirmedKeys.set(idempotencyKey, result);
    return delay(result, MOCK_LATENCY_MS + 400);
  },

  // ---------- integrator ----------
  homeSummary(): Promise<HomeSummary> {
    const upcoming = MOCK_EVENTS.slice(0, 5);
    return delay({
      aeriva: envelope('AERIVA', MOCK_AERIVA_SUMMARY, aerivaOverride),
      localloop: scenario === 'localloop_empty' ? envelope('LocalLoop', { items: [] }) : envelope('LocalLoop', { items: upcoming }, localloopOverride),
      generated_at: new Date().toISOString(),
      integration_mode: 'mock',
    });
  },
  environment(date?: string): Promise<EnvironmentResponse> {
    return delay(envelope('AERIVA', { ...MOCK_FORECAST, date: date ?? MOCK_FORECAST.date }, aerivaOverride));
  },
  events(query: EventsQuery = {}): Promise<EventsResponse> {
    const page = query.page ?? 1;
    const size = query.page_size ?? 6;
    const now = new Date();
    const endOfWeek = addDays(now, 7);
    let list = scenario === 'localloop_empty' ? [] : MOCK_EVENTS;
    if (query.category) list = list.filter((e) => e.category === query.category);
    if (query.date === 'today') list = list.filter((e) => e.start_at && toISODate(new Date(e.start_at)) === toISODate(now));
    if (query.date === 'week') list = list.filter((e) => e.start_at && new Date(e.start_at) <= endOfWeek);
    if (query.date === 'weekend') list = list.filter((e) => e.start_at && [0, 6].includes(new Date(e.start_at).getDay()));
    const items = list.slice((page - 1) * size, page * size);
    const next = page * size < list.length ? page + 1 : null;
    return delay(
      envelope('LocalLoop', { items, page, page_size: size, total: list.length, next_page: next, categories: MOCK_EVENT_CATEGORIES }, localloopOverride),
    );
  },
  event(id: string): Promise<EventDetailResponse> {
    const e = MOCK_EVENTS.find((x) => x.id === id);
    if (!e) return delay({ status: 'error', source: 'LocalLoop', data: null, message: 'Acara tidak ditemukan.' } as SourceEnvelope<PublicEvent>);
    return delay(envelope('LocalLoop', e, localloopOverride));
  },
  visitPlan(reservationId: string | number): Promise<VisitPlan> {
    const r = reservations.find((x) => String(x.id) === String(reservationId));
    if (!r) return fail('Reservasi tidak ditemukan', 404, 'not_found');
    const events = scenario === 'localloop_empty'
      ? []
      : MOCK_EVENTS.filter((event) => event.start_at?.slice(0, 10) === r.date);
    return delay({
      reservation_id: r.id,
      facility_name: r.facility_name,
      unit_name: r.unit_name ?? 'Unit reservasi',
      date: r.date,
      start_time: r.start_time,
      end_time: r.end_time,
      environment: envelope('AERIVA', MOCK_FORECAST, aerivaOverride),
      events: envelope('LocalLoop', events, localloopOverride),
      generated_at: new Date().toISOString(),
    });
  },
  health(): Promise<{ status: string; services: Record<string, 'ok' | 'degraded' | 'down'> }> {
    return delay({
      status: scenario === 'normal' ? 'ok' : 'degraded',
      services: {
        'Core API (reservasi)': 'ok',
        'Katalog fasilitas': 'ok',
        AERIVA: aerivaOverride === 'error' ? 'down' : 'ok',
        LocalLoop: localloopOverride === 'error' ? 'down' : 'ok',
      },
    });
  },
};
