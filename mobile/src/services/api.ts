import { API_URL, CORE_URL, INTEGRATOR_URL, REQUEST_TIMEOUT_MS } from '@/constants/config';
import { getToken } from './token';

export type ApiErrorKind = 'network' | 'timeout' | 'unauthorized' | 'conflict' | 'validation' | 'not_found' | 'server' | 'unknown';

export class ApiError extends Error {
  readonly status: number;
  readonly kind: ApiErrorKind;
  readonly code?: string;
  readonly detail?: unknown;

  constructor(message: string, status: number, kind: ApiErrorKind, code?: string, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.kind = kind;
    this.code = code;
    this.detail = detail;
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  auth?: boolean;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

let unauthorizedHandler: (() => void) | null = null;
/** AuthProvider mendaftarkan handler ini agar 401 otomatis mengakhiri sesi. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

function buildUrl(base: string, path: string, query?: Query): string {
  const url = `${base.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return params ? `${url}?${params}` : url;
}

/** FastAPI: {detail: "..."} atau {detail: [{msg, loc}]} atau {detail: {code, message}} */
function extractMessage(payload: unknown, fallback: string): { message: string; code?: string } {
  if (!payload || typeof payload !== 'object') return { message: fallback };
  const error = (payload as { error?: unknown }).error;
  if (error && typeof error === 'object') {
    const e = error as { message?: string; code?: string };
    if (e.message) return { message: e.message, code: e.code };
  }
  const detail = (payload as { detail?: unknown }).detail;
  if (typeof detail === 'string') return { message: detail };
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: string };
    return { message: first?.msg ?? fallback };
  }
  if (detail && typeof detail === 'object') {
    const d = detail as { message?: string; code?: string };
    return { message: d.message ?? fallback, code: d.code };
  }
  const msg = (payload as { message?: string }).message;
  return { message: msg ?? fallback };
}

function kindFromStatus(status: number): ApiErrorKind {
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 400 || status === 422) return 'validation';
  if (status >= 500) return 'server';
  return 'unknown';
}

async function request<T>(base: string, path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, auth = true, headers = {}, signal, timeoutMs = REQUEST_TIMEOUT_MS } = opts;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  const finalHeaders: Record<string, string> = { Accept: 'application/json', ...headers };
  if (body !== undefined) finalHeaders['Content-Type'] = 'application/json';
  if (auth) {
    const token = await getToken();
    if (token) finalHeaders.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(base, path, query), {
      method,
      headers: finalHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (e) {
    const aborted = (e as { name?: string })?.name === 'AbortError';
    if (aborted && signal?.aborted) throw new ApiError('Dibatalkan', 0, 'unknown');
    throw aborted
      ? new ApiError('Server terlalu lama merespons. Coba lagi.', 0, 'timeout')
      : new ApiError('Tidak dapat terhubung. Periksa koneksi, lalu coba lagi.', 0, 'network');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }

  const text = await res.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!res.ok) {
    const kind = kindFromStatus(res.status);
    const { message, code } = extractMessage(payload, `Terjadi kesalahan (${res.status}).`);
    if (kind === 'unauthorized' && auth) unauthorizedHandler?.();
    throw new ApiError(message, res.status, kind, code, payload);
  }
  return payload as T;
}

function client(base: string) {
  return {
    get: <T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) => request<T>(base, path, { ...opts, method: 'GET' }),
    post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
      request<T>(base, path, { ...opts, method: 'POST', body }),
  };
}

/** Core API CourtSlot (STB). */
export const coreApi = client(API_URL);
/** Integrator milik kita — jalur mobile ke AERIVA dan LocalLoop. */
export const integratorApi = client(INTEGRATOR_URL);
/** Endpoint health Core berada di /api/health, di luar prefix /api/v1. */
export const coreSystemApi = client(CORE_URL);

export function toErrorMessage(e: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error && e.message) return e.message;
  return fallback;
}
