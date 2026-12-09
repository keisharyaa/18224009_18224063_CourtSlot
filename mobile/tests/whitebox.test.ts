
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import {
  renderHook,
  act,
  cleanup,
} from '@testing-library/react';

// ============================================================
// APPLICATION IMPORTS
// ============================================================

import {
  validateEmail,
  validateLogin,
  validateRegister,
  hasErrors,
} from '@/features/auth/validation';

import {
  login,
  register,
} from '@/features/auth/api';

import {
  createReservation,
  getMyReservations,
  getReservation,
  cancelReservation,
} from '@/features/reservasi/api';

import {
  computeQuota,
  quotaGroupFor,
} from '@/features/reservasi/quota';

import type {
  Reservation,
} from '@/features/reservasi/types';

import {
  getPayment,
  confirmPayment,
} from '@/features/pembayaran/api';

import {
  mapEvent,
  getEvents,
  getEvent,
} from '@/features/acara/api';

import {
  mapEnvironmentPayload,
  getEnvironmentForecast,
} from '@/features/lingkungan/api';

import {
  getHomeSummary,
} from '@/features/beranda/api';

import {
  sourceEnvelope,
} from '@/services/integrator';

import {
  coreApi,
  setUnauthorizedHandler,
  toErrorMessage,
} from '@/services/api';

import type {
  IntegratorSource,
} from '@/services/types';

import {
  useCountdown,
} from '@/hooks/useCountdown';

import {
  formatCountdown,
  formatRupiah,
  formatTimeRange,
  minutesBetween,
} from '@/utils/format';

// ============================================================
// MOCK CONFIGURATION
// ============================================================

vi.mock('@/constants/config', () => ({
  API_URL: 'http://core.test/api/v1',
  CORE_URL: 'http://core.test',
  INTEGRATOR_URL: 'http://integrator.test',
  USE_MOCK: false,
  REQUEST_TIMEOUT_MS: 12000,
}));

vi.mock('@/services/token', () => ({
  getToken: vi.fn(async () => 'test-token'),
}));

vi.mock('@/services/mock/server', () => ({
  mockServer: {},
}));

vi.mock('react-native', () => ({
  AppState: {
    addEventListener: vi.fn(() => ({
      remove: vi.fn(),
    })),
  },
}));

// ============================================================
// TEST FIXTURES AND HELPERS
// ============================================================

const start = '2026-12-10T07:00:00+07:00';

it('formats ISO slot times in Jakarta without exposing raw timestamps', () => {
  expect(formatTimeRange('2026-12-11T12:00:00+07:00', '2026-12-11T13:00:00+07:00'))
    .toBe('12.00–13.00 WIB');
});
const end = '2026-12-10T08:00:00+07:00';

const rawReservation = {
  id: 'res-1',
  facility_id: 'fac-1',
  facility_name: 'GOR Bandung',
  unit_id: 'unit-1',
  unit_name: 'Lapangan Basket',
  start,
  end,
  status: 'CONFIRMED',
  slot_count: 1,
  party_size: 2,
  total_fee: 15000,
  created_at: start,
  refund_required: false,
};

const rawPayment = {
  id: 'pay-1',
  reservation_id: 'res-1',
  amount: 15000,
  status: 'PENDING',
  reference_code: 'SIM-123',
  created_at: '2026-12-08T10:00:00Z',
  expires_at: '2026-12-08T10:15:00Z',
  server_time: '2026-12-08T10:05:00Z',
  reservation_status: 'PENDING_PAYMENT',
  label: 'Mode simulasi',
};

const availableSource: IntegratorSource = {
  status: 'ok',
  cached: false,
  stale: false,
  updated_at: '2026-12-08T10:00:00Z',
  error_code: null,
  message: null,
};

const unavailableSource: IntegratorSource = {
  ...availableSource,
  status: 'unavailable',
  error_code: 'UPSTREAM_UNAVAILABLE',
  message: 'Partner service unavailable',
};

const rawEvent: Parameters<typeof mapEvent>[0] = {
  id: 1,
  title: 'LocalLoop Test Community Event',
  capacity: 2,
  waitlist_enabled: true,
  status: 'published',
  category: 'community',
  description: 'Event pengujian LocalLoop.',
  event_format: 'in_person',
  starts_at: '2026-11-28T20:32:10Z',
  ends_at: '2026-11-28T22:32:10Z',
  location: 'Bandung, Jawa Barat',
};

const aerivaEnvironment = {
  location: {
    lat: -6.9175,
    lon: 107.6191,
    selected_from: 'pilot_city_reference',
  },

  assessment: {
    data_status: 'available' as const,
    generated_at: '2026-12-08T13:53:56Z',

    periods: [
      {
        start: '2026-12-08T13:00:00Z',
        end: '2026-12-08T14:00:00Z',
        assessment_status: 'available' as const,
        caution_level: 'high_caution',

        indicators: [
          {
            type: 'temperature',
            value: 24.6,
            status: 'available' as const,
          },
          {
            type: 'apparent_temperature',
            value: 29.6,
            status: 'available' as const,
          },
          {
            type: 'precipitation_probability',
            value: 32,
            status: 'available' as const,
          },
          {
            type: 'uv_index',
            value: 0,
            status: 'available' as const,
          },
          {
            type: 'us_aqi',
            value: 165,
            status: 'available' as const,
          },
        ],
      },
    ],
  },

  recommendations: {
    status: 'insufficient_data' as const,
    recommended_period: null,
    reasons: [],
    message: 'Belum tersedia rekomendasi periode.',
  },
};

const fetchMock = vi.fn<typeof fetch>();

function respond(data: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(data), {
      status,
      headers: {
        'Content-Type': 'application/json',
      },
    })
  );
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  setUnauthorizedHandler(null);
});

afterEach(() => {
  cleanup();
  setUnauthorizedHandler(null);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// ============================================================
// 1. AUTHENTICATION VALIDATION
// ============================================================

describe('Authentication validation', () => {
  it.each([
    '',
    '   ',
    'invalid-email',
    'user@',
    'user@example',
  ])('rejects invalid email: %s', email => {
    expect(validateEmail(email)).toBeDefined();
  });

  it('accepts valid email with whitespace', () => {
    expect(
      validateEmail(' user@example.com ')
    ).toBeUndefined();
  });

  it('rejects empty login fields', () => {
    const result = validateLogin({
      email: '',
      password: '',
    });

    expect(result.email).toBeDefined();
    expect(result.password).toBeDefined();
    expect(hasErrors(result)).toBe(true);
  });

  it('accepts valid login credentials', () => {
    expect(
      hasErrors(
        validateLogin({
          email: 'user@example.com',
          password: 'password123',
        })
      )
    ).toBe(false);
  });

  it('rejects invalid registration fields', () => {
    const result = validateRegister({
      name: '',
      email: 'invalid',
      password: 'short',
      confirm: 'wrong',
      agree: false,
    });

    expect(result.name).toBeDefined();
    expect(result.email).toBeDefined();
    expect(result.password).toBeDefined();
    expect(result.confirm).toBeDefined();
    expect(result.agree).toBeDefined();
  });

  it('accepts valid registration at password boundary', () => {
    const result = validateRegister({
      name: 'Tester',
      email: 'tester@example.com',
      password: '12345678',
      confirm: '12345678',
      agree: true,
    });

    expect(hasErrors(result)).toBe(false);
  });

  it('rejects mismatching password confirmation', () => {
    const result = validateRegister({
      name: 'Tester',
      email: 'tester@example.com',
      password: 'password123',
      confirm: 'password456',
      agree: true,
    });

    expect(result.confirm).toBeDefined();
    expect(hasErrors(result)).toBe(true);
  });

  it('sends login without authorization header', async () => {
    const session = {
      access_token: 'new-token',
      token_type: 'bearer',
      expires_in: 3600,
      user: {
        id: 'usr-1',
        name: 'Tester',
        email: 'tester@example.com',
      },
    };

    respond(session);

    const result = await login({
      email: ' tester@example.com ',
      password: 'password123',
    });

    expect(result).toEqual(session);

    const [url, options] = fetchMock.mock.calls[0];

    expect(url).toBe(
      'http://core.test/api/v1/auth/login'
    );

    expect(
      new Headers(options?.headers)
        .has('Authorization')
    ).toBe(false);

    expect(
      JSON.parse(String(options?.body))
    ).toEqual({
      email: 'tester@example.com',
      password: 'password123',
    });
  });

  it('wraps registration response correctly', async () => {
    const user = {
      id: 'usr-1',
      name: 'Tester',
      email: 'tester@example.com',
    };

    respond(user, 201);

    const result = await register({
      name: ' Tester ',
      email: ' tester@example.com ',
      password: 'password123',
    });

    expect(result).toEqual({ user });
  });
});

// ============================================================
// 2. RESERVATION LOGIC
// ============================================================

describe('Reservation logic', () => {
  it.each([
    ['CONFIRMED', 'CONFIRMED'],
    ['PENDING_PAYMENT', 'PENDING_PAYMENT'],
    ['EXPIRED_UNPAID', 'EXPIRED_UNPAID'],
    ['CANCELLED_BY_USER', 'CANCELLED'],
    ['COMPLETED', 'COMPLETED'],
    ['NO_SHOW', 'NO_SHOW'],
  ])('maps status %s to %s', async (raw, expected) => {
    respond({
      items: [
        {
          ...rawReservation,
          status: raw,
        },
      ],
    });

    const result = await getMyReservations();

    expect(result[0].status).toBe(expected);
    expect(result[0].facility_name).toBe('GOR Bandung');
    expect(result[0].unit_name).toBe('Lapangan Basket');
    expect(result[0].participants).toBe(2);
    expect(result[0].total_price).toBe(15000);
    expect(result[0].start_time).toBe('07:00');
    expect(result[0].end_time).toBe('08:00');
  });

  it('sends booking payload to Core API', async () => {
    respond(rawReservation, 201);

    const result = await createReservation({
      unit_id: 'unit-1',
      start,
      slot_count: 1,
      party_size: 2,
    });

    expect(result.id).toBe('res-1');

    const [url, options] = fetchMock.mock.calls[0];

    expect(url).toBe(
      'http://core.test/api/v1/reservations'
    );

    expect(options?.method).toBe('POST');

    expect(
      JSON.parse(String(options?.body))
    ).toEqual({
      unit_id: 'unit-1',
      start,
      slot_count: 1,
      party_size: 2,
    });

    expect(
      new Headers(options?.headers)
        .get('Authorization')
    ).toBe('Bearer test-token');
  });

  it('finds reservation in current user list', async () => {
    respond({
      items: [rawReservation],
    });

    const result = await getReservation('res-1');

    expect(result.id).toBe('res-1');
  });

  it('rejects unknown reservation', async () => {
    respond({ items: [] });

    await expect(
      getReservation('missing')
    ).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });
  });

  it('handles empty reservation list', async () => {
    respond({ items: [] });

    expect(
      await getMyReservations()
    ).toEqual([]);
  });

  it('preserves cancellation and refund status', async () => {
    respond({
      id: 'res-1',
      status: 'CANCELLED_BY_USER',
      refund_required: true,
    });

    const result = await cancelReservation(
      'res-1',
      { reason: 'Tidak jadi hadir' }
    );

    expect(result.refund_required).toBe(true);
    expect(result.status).toBe('CANCELLED_BY_USER');
  });
});

// ============================================================
// 3. BOOKING QUOTA
// ============================================================

describe('Weekly quota logic', () => {
  it('counts only active reservations in current week', () => {
    vi.useFakeTimers();

    vi.setSystemTime(
      new Date(2026, 11, 8, 12, 0, 0)
    );

    const base: Reservation = {
      id: 'res-1',
      facility_id: 'fac-1',
      facility_name: 'GOR',
      unit_id: 'unit-1',
      date: '2026-12-10',
      start_time: '07:00',
      end_time: '08:00',
      participants: 1,
      status: 'CONFIRMED',
      total_price: 0,
      created_at: start,
    };

    const list: Reservation[] = [
      base,
      {
        ...base,
        id: 'res-2',
        status: 'PENDING_PAYMENT',
      },
      {
        ...base,
        id: 'res-3',
        status: 'CANCELLED',
      },
      {
        ...base,
        id: 'res-4',
        status: 'EXPIRED_UNPAID',
      },
      {
        ...base,
        id: 'res-5',
        date: '2026-12-17',
      },
    ];

    const quota = computeQuota(
      list,
      new Map([['fac-1', 'lapangan']])
    );

    const olahraga = quota.rows.find(
      row => row.key === 'olahraga'
    );

    expect(olahraga?.used).toBe(2);
    expect(olahraga?.max).toBe(2);
  });

  it('maps facility types to quota groups', () => {
    expect(
      quotaGroupFor('lapangan').key
    ).toBe('olahraga');

    expect(
      quotaGroupFor('gedung').key
    ).toBe('taman');

    expect(
      quotaGroupFor('perpustakaan').key
    ).toBe('baca');
  });
});

// ============================================================
// 4. PAYMENT LOGIC
// ============================================================

describe('Payment logic', () => {
  it.each([
    ['PENDING', 'PENDING_PAYMENT', 'PENDING_PAYMENT'],
    ['PAID', 'CONFIRMED', 'PAID'],
    ['CANCELLED', 'CANCELLED_BY_USER', 'CANCELLED'],
    ['EXPIRED', 'EXPIRED_UNPAID', 'EXPIRED_UNPAID'],
  ])(
    'maps payment %s and reservation %s',
    async (paymentStatus, reservationStatus, expected) => {
      respond({
        ...rawPayment,
        status: paymentStatus,
        reservation_status: reservationStatus,
      });

      const result = await getPayment('res-1');

      expect(result.status).toBe(expected);
      expect(result.amount).toBe(15000);
      expect(result.currency).toBe('IDR');
      expect(result.hold_seconds).toBe(900);
      expect(result.simulation_code).toBe('SIM-123');
      expect(result.server_time).toBe(
        rawPayment.server_time
      );
    }
  );

  it('confirms payment using payment ID', async () => {
    respond(rawPayment);

    respond({
      payment_id: 'pay-1',
      reservation_id: 'res-1',
      status: 'PAID',
      reservation_status: 'CONFIRMED',
    });

    const result = await confirmPayment('res-1');

    expect(result.status).toBe('PAID');

    const [url, options] = fetchMock.mock.calls[1];

    expect(url).toBe(
      'http://core.test/api/v1/payments/pay-1/confirm'
    );

    expect(options?.method).toBe('POST');
  });

  it.each([
    [
      'CANCELLED',
      'CANCELLED_BY_USER',
      'PAYMENT_CANCELLED',
    ],
    [
      'EXPIRED',
      'EXPIRED_UNPAID',
      'PAYMENT_EXPIRED',
    ],
  ])(
    'rejects confirmation of %s payment',
    async (status, reservationStatus, code) => {
      respond({
        ...rawPayment,
        status,
        reservation_status: reservationStatus,
      });

      await expect(
        confirmPayment('res-1')
      ).rejects.toMatchObject({
        status: 409,
        code,
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
    }
  );
});

// ============================================================
// 5. PAYMENT COUNTDOWN
// ============================================================

describe('Payment countdown', () => {
  it('corrects clock skew and stops at zero', () => {
    vi.useFakeTimers();

    vi.setSystemTime(
      new Date('2026-12-08T10:00:00Z')
    );

    const { result } = renderHook(() =>
      useCountdown(
        '2026-12-08T10:07:00Z',
        '2026-12-08T10:05:00Z'
      )
    );

    expect(result.current).toBe(120);

    act(() => {
      vi.advanceTimersByTime(30000);
    });

    expect(result.current).toBe(90);

    act(() => {
      vi.advanceTimersByTime(100000);
    });

    expect(result.current).toBe(0);
  });

  it('returns zero without payment data', () => {
    const { result } = renderHook(() =>
      useCountdown(undefined, undefined)
    );

    expect(result.current).toBe(0);
  });

  it('applies server time when payment data arrives asynchronously', () => {
    vi.useFakeTimers();

    vi.setSystemTime(
      new Date('2026-12-08T10:00:00Z')
    );

    type Props = {
      expiry?: string;
      server?: string;
    };

    const initialProps: Props = {
      expiry: undefined,
      server: undefined,
    };

    const { result, rerender } = renderHook(
      ({ expiry, server }: Props) =>
        useCountdown(expiry, server),
      { initialProps }
    );

    expect(result.current).toBe(0);

    rerender({
      expiry: '2026-12-08T10:07:00Z',
      server: '2026-12-08T10:05:00Z',
    });

    expect(result.current).toBe(120);
  });

  it('returns zero for already expired payment', () => {
    vi.useFakeTimers();

    vi.setSystemTime(
      new Date('2026-12-08T10:10:00Z')
    );

    const { result } = renderHook(() =>
      useCountdown(
        '2026-12-08T10:07:00Z',
        '2026-12-08T10:10:00Z'
      )
    );

    expect(result.current).toBe(0);
  });
});

// ============================================================
// 6. API ERROR HANDLING
// ============================================================

describe('API client error handling', () => {
  it.each([
    [400, 'validation'],
    [401, 'unauthorized'],
    [403, 'unauthorized'],
    [404, 'not_found'],
    [409, 'conflict'],
    [422, 'validation'],
    [503, 'server'],
  ])('maps HTTP %s to %s', async (status, kind) => {
    respond(
      {
        error: {
          code: 'TEST_ERROR',
          message: 'Simulated error',
        },
      },
      status
    );

    await expect(
      coreApi.get('/test')
    ).rejects.toMatchObject({
      status,
      kind,
      code: 'TEST_ERROR',
      message: 'Simulated error',
    });
  });

  it('triggers unauthorized session handler', async () => {
    const handler = vi.fn();

    setUnauthorizedHandler(handler);

    respond(
      {
        error: {
          code: 'UNAUTHORIZED',
          message: 'Session expired',
        },
      },
      401
    );

    await expect(
      coreApi.get('/auth/me')
    ).rejects.toMatchObject({
      status: 401,
    });

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('does not trigger session handler for public requests', async () => {
    const handler = vi.fn();

    setUnauthorizedHandler(handler);

    respond({ detail: 'Unauthorized' }, 401);

    await expect(
      coreApi.get('/public', { auth: false })
    ).rejects.toMatchObject({
      status: 401,
    });

    expect(handler).not.toHaveBeenCalled();
  });

  it('handles network failure', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Network failure')
    );

    await expect(
      coreApi.get('/test')
    ).rejects.toMatchObject({
      status: 0,
      kind: 'network',
    });
  });

  it('handles request timeout', async () => {
    vi.useFakeTimers();

    fetchMock.mockImplementationOnce(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options?.signal?.addEventListener(
            'abort',
            () => reject(
              new DOMException(
                'Aborted',
                'AbortError'
              )
            )
          );
        })
    );

    const request = coreApi.get('/slow', {
      auth: false,
      timeoutMs: 10,
    });

    const assertion = expect(
      request
    ).rejects.toMatchObject({
      kind: 'timeout',
      status: 0,
    });

    await vi.advanceTimersByTimeAsync(10);

    await assertion;
  });

  it('preserves error message for UI', () => {
    expect(
      toErrorMessage(new Error('Test error'))
    ).toBe('Test error');
  });
});

// ============================================================
// 7. INTEGRATOR SOURCE STATE
// ============================================================

describe('Integration source mapping', () => {
  it('preserves available data', () => {
    const result = sourceEnvelope(
      'AERIVA',
      availableSource,
      { aqi: 50 },
      'real'
    );

    expect(result.status).toBe('available');
    expect(result.data).toEqual({ aqi: 50 });
    expect(result.stale).toBe(false);
  });

  it('marks cached stale data explicitly', () => {
    const result = sourceEnvelope(
      'AERIVA',
      {
        ...availableSource,
        status: 'stale',
        cached: true,
        stale: true,
      },
      { aqi: 50 },
      'real'
    );

    expect(result.status).toBe('available');
    expect(result.stale).toBe(true);
    expect(result.cached).toBe(true);
    expect(result.source).toContain('data tersimpan');
  });

  it.each([
    ['not_covered', 'not_covered'],
    ['unavailable', 'error'],
  ] as const)(
    'does not expose invalid data for %s',
    (raw, expected) => {
      const result = sourceEnvelope(
        'AERIVA',
        {
          ...availableSource,
          status: raw,
        },
        { aqi: 50 }
      );

      expect(result.status).toBe(expected);
      expect(result.data).toBeNull();
    }
  );

  it('labels mock data as fixtures', () => {
    const result = sourceEnvelope(
      'LocalLoop',
      availableSource,
      { items: [] },
      'mock'
    );

    expect(result.source).toContain('fixture');
    expect(result.integration_mode).toBe('mock');
  });
});

// ============================================================
// 8. AERIVA INTEGRATION
// ============================================================

describe('AERIVA environmental data mapping', () => {
  it('maps real partner us_aqi and high_caution fields', () => {
    const result = mapEnvironmentPayload({
      integration_mode: 'real',
      city: 'Bandung',
      sources: {
        aeriva: availableSource,
      },
      environment: aerivaEnvironment,
    });

    expect(result.status).toBe('available');
    expect(result.data?.level).toBe('HIGH_CAUTION');
    expect(result.data?.indicators.aqi).toBe(165);
    expect(result.data?.indicators.temperature_c).toBe(24.6);
    expect(result.data?.indicators.uv_index).toBe(0);
    expect(result.data?.indicators.rain_probability).toBe(32);
  });

  it.each([
    ['good', 'GOOD'],
    ['moderate', 'MODERATE'],
    ['caution', 'CAUTION'],
    ['high_caution', 'HIGH_CAUTION'],
  ])('maps caution level %s', (raw, expected) => {
    const result = mapEnvironmentPayload({
      integration_mode: 'real',
      sources: {
        aeriva: availableSource,
      },
      environment: {
        ...aerivaEnvironment,

        assessment: {
          ...aerivaEnvironment.assessment,

          periods: [
            {
              ...aerivaEnvironment.assessment.periods[0],
              caution_level: raw,
            },
          ],
        },
      },
    });

    expect(result.data?.level).toBe(expected);
  });

  it('recognizes legacy AQI indicator names', () => {
    const result = mapEnvironmentPayload({
      integration_mode: 'real',
      sources: {
        aeriva: availableSource,
      },
      environment: {
        assessment: {
          data_status: 'available',
          periods: [
            {
              start,
              end,
              assessment_status: 'available',
              caution_level: 'moderate',
              indicators: [
                {
                  type: 'aqi',
                  value: 75,
                  status: 'available',
                },
              ],
            },
          ],
        },
      },
    });

    expect(result.data?.indicators.aqi).toBe(75);
  });

  it('never treats insufficient environmental data as safe', () => {
    const result = mapEnvironmentPayload({
      integration_mode: 'real',
      sources: {
        aeriva: availableSource,
      },
      environment: {
        assessment: {
          data_status: 'partial',
          periods: [
            {
              start,
              end,
              assessment_status: 'insufficient_data',
              caution_level: null,
              indicators: [],
            },
          ],
        },
      },
    });

    expect(result.status).toBe('error');
    expect(result.data).toBeNull();
  });

  it('does not fabricate unavailable indicator values', () => {
    const result = mapEnvironmentPayload({
      integration_mode: 'real',
      sources: {
        aeriva: availableSource,
      },
      environment: {
        assessment: {
          data_status: 'partial',
          periods: [
            {
              start,
              end,
              assessment_status: 'available',
              caution_level: 'moderate',
              indicators: [
                {
                  type: 'us_aqi',
                  value: null,
                  status: 'unavailable',
                },
              ],
            },
          ],
        },
      },
    });

    expect(result.data?.indicators.aqi).toBeNull();
  });

  it('handles locations outside forecast coverage', () => {
    const result = mapEnvironmentPayload({
      integration_mode: 'real',
      sources: {
        aeriva: {
          ...availableSource,
          status: 'not_covered',
        },
      },
      environment: null,
    });

    expect(result.status).toBe('not_covered');
    expect(result.data).toBeNull();
  });

  it('handles unavailable environmental source', () => {
    const result = mapEnvironmentPayload({
      integration_mode: 'real',
      sources: {
        aeriva: unavailableSource,
      },
      environment: null,
    });

    expect(result.status).toBe('error');
    expect(result.data).toBeNull();
  });

  it('does not fabricate a recommendation', () => {
    const result = mapEnvironmentPayload({
      integration_mode: 'real',
      sources: {
        aeriva: availableSource,
      },
      environment: aerivaEnvironment,
    });

    expect(result.data?.recommendations).toEqual([]);
  });

  it('labels pilot city reference correctly', () => {
    const result = mapEnvironmentPayload({
      integration_mode: 'real',
      city: 'Bandung',
      sources: {
        aeriva: availableSource,
      },
      environment: aerivaEnvironment,
    });

    expect(result.data?.area_name).toContain('Bandung');

    expect(result.data?.area_name).toContain(
      'titik representatif'
    );
  });

  it('requests the new Integrator home endpoint', async () => {
    respond({
      integration_mode: 'real',
      city: 'Bandung',
      window: { start, end },
      sources: {
        aeriva: availableSource,
        localloop: availableSource,
      },
      environment: aerivaEnvironment,
      events: [],
    });

    const result = await getEnvironmentForecast();

    expect(result.status).toBe('available');
    expect(result.data?.indicators.aqi).toBe(165);

    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://integrator.test/api/v1/home'
    );
  });
});

// ============================================================
// 9. LOCALLOOP INTEGRATION
// ============================================================

describe('LocalLoop event mapping', () => {
  it('maps actual LocalLoop event structure', () => {
    const event = mapEvent(rawEvent);

    expect(event.id).toBe('1');
    expect(event.title).toBe(rawEvent.title);
    expect(event.location_name).toBe(
      'Bandung, Jawa Barat'
    );
  });

  it('maps explicitly matched facility', () => {
    const event = mapEvent({
      id: 123,
      title: 'Sports Festival',
      category: 'Olahraga',
      starts_at: start,
      ends_at: end,
      location: 'Bandung',
      facility_match: {
        facility_id: 'fac-1',
      },
    });

    expect(event.id).toBe('123');
    expect(event.category).toBe('Olahraga');
    expect(event.facility_id).toBe('fac-1');
  });

  it('handles event with missing optional fields', () => {
    const event = mapEvent({
      id: 123,
      title: 'Festival',
    });

    expect(event.category).toBe('Lainnya');
    expect(event.start_at).toBeNull();

    expect(event.location_name).toBe(
      'Lokasi belum ditentukan'
    );
  });

  it('maps catalog and deduplicates categories', async () => {
    respond({
      integration_mode: 'real',
      source: availableSource,
      items: [
        {
          ...rawEvent,
          id: 1,
        },
        {
          ...rawEvent,
          id: 2,
        },
      ],
    });

    const result = await getEvents();

    expect(result.data?.total).toBe(2);
    expect(result.data?.categories).toHaveLength(1);

    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://integrator.test/api/v1/events'
    );
  });

  it('handles successful empty event catalog', async () => {
    respond({
      integration_mode: 'real',
      source: availableSource,
      items: [],
    });

    const result = await getEvents();

    expect(result.status).toBe('available');
    expect(result.data?.total).toBe(0);
    expect(result.data?.items).toEqual([]);
  });

  it('handles unavailable LocalLoop catalog', async () => {
    respond({
      integration_mode: 'real',
      source: unavailableSource,
      items: [],
    });

    const result = await getEvents();

    expect(result.status).toBe('error');
    expect(result.data).toBeNull();
  });

  it('maps event detail from the new endpoint', async () => {
    respond({
      integration_mode: 'real',
      source: availableSource,
      event: rawEvent,
    });

    const result = await getEvent('1');

    expect(result.data?.id).toBe('1');

    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://integrator.test/api/v1/events/1'
    );
  });

  it('rejects event detail when resource is missing', async () => {
    respond(
      {
        detail: 'Event tidak ditemukan.',
      },
      404
    );

    await expect(
      getEvent('999999')
    ).rejects.toMatchObject({
      status: 404,
    });
  });
});


// ============================================================
// 10. HOME AGGREGATION
// ============================================================

describe('Home summary integration', () => {
  it('maps both available partner sources', async () => {
    respond({
      integration_mode: 'real',
      city: 'Bandung',
      window: { start, end },

      sources: {
        aeriva: availableSource,
        localloop: availableSource,
      },

      environment: aerivaEnvironment,
      events: [rawEvent],
    });

    const result = await getHomeSummary();

    expect(result.aeriva.status).toBe('available');

    expect(result.aeriva.data?.main_indicator).toEqual({
      label: 'Kualitas udara',
      value: 'AQI 165',
    });

    expect(result.aeriva.data?.level).toBe('HIGH_CAUTION');

    expect(result.localloop.status).toBe('available');
    expect(result.localloop.data?.items).toHaveLength(1);

    expect(result.city).toBe('Bandung');
    expect(result.integration_mode).toBe('real');
  });

  it('preserves LocalLoop when AERIVA fails', async () => {
    respond({
      integration_mode: 'real',
      city: 'Bandung',
      window: { start, end },

      sources: {
        aeriva: unavailableSource,
        localloop: availableSource,
      },

      environment: null,
      events: [rawEvent],
    });

    const result = await getHomeSummary();

    expect(result.aeriva.status).toBe('error');
    expect(result.aeriva.data).toBeNull();

    expect(result.localloop.status).toBe('available');
    expect(result.localloop.data?.items).toHaveLength(1);
  });

  it('preserves AERIVA when LocalLoop fails', async () => {
    respond({
      integration_mode: 'real',
      city: 'Bandung',
      window: { start, end },

      sources: {
        aeriva: availableSource,
        localloop: unavailableSource,
      },

      environment: aerivaEnvironment,
      events: [],
    });

    const result = await getHomeSummary();

    expect(result.aeriva.status).toBe('available');

    expect(result.aeriva.data?.main_indicator).toEqual({
      label: 'Kualitas udara',
      value: 'AQI 165',
    });

    expect(result.aeriva.data?.level).toBe('HIGH_CAUTION');

    expect(result.localloop.status).toBe('error');
    expect(result.localloop.data).toBeNull();
  });

  it('handles both partners being unavailable', async () => {
    respond({
      integration_mode: 'real',
      city: 'Bandung',
      window: { start, end },

      sources: {
        aeriva: unavailableSource,
        localloop: unavailableSource,
      },

      environment: null,
      events: [],
    });

    const result = await getHomeSummary();

    expect(result.aeriva.status).toBe('error');
    expect(result.aeriva.data).toBeNull();

    expect(result.localloop.status).toBe('error');
    expect(result.localloop.data).toBeNull();
  });
});


// ============================================================
// 11. FORMATTING UTILITIES
// ============================================================

describe('Formatting utilities', () => {
  it.each([
    [900, '15:00'],
    [61, '01:01'],
    [0, '00:00'],
    [-5, '00:00'],
  ])('formats countdown %s', (seconds, expected) => {
    expect(
      formatCountdown(seconds)
    ).toBe(expected);
  });

  it('formats Indonesian currency', () => {
    expect(formatRupiah(15000)).toBe('Rp15.000');
    expect(formatRupiah(0)).toBe('Rp0');
  });

  it('calculates reservation duration', () => {
    expect(
      minutesBetween('07:00', '09:30')
    ).toBe(150);
  });
});
