import axios from 'axios';
import { API_BASE_URL } from '@/constants/config';
import { tokenStorage } from '@/services/storage/tokenStorage';

type AuthRequestConfig = {
  skipAuth?: boolean;
};

let unauthorizedHandler: (() => void) | undefined;

export function setUnauthorizedHandler(handler: (() => void) | undefined) {
  unauthorizedHandler = handler;
}

export const httpClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
  timeout: 15_000,
});

httpClient.interceptors.request.use(async (config) => {
  if (__DEV__) {
    console.info(`[API] -> ${(config.method ?? 'get').toUpperCase()} ${config.baseURL ?? ''}${config.url ?? ''}`);
  }
  if ((config as typeof config & AuthRequestConfig).skipAuth) return config;
  if (config.url?.includes('/auth/')) return config;
  const token = await tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

httpClient.interceptors.response.use(
  (response) => {
    if (__DEV__) {
      console.info(`[API] <- ${response.status} ${(response.config.method ?? 'get').toUpperCase()} ${response.config.baseURL ?? ''}${response.config.url ?? ''}`);
    }
    return response;
  },
  async (error: unknown) => {
    if (__DEV__ && axios.isAxiosError(error)) {
      const config = error.config;
      const status = error.response?.status ?? error.code ?? 'NO_RESPONSE';
      console.warn(`[API] !! ${status} ${(config?.method ?? 'get').toUpperCase()} ${config?.baseURL ?? ''}${config?.url ?? ''}`);
    }
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const url = error.config?.url ?? '';
      if (!url.includes('/auth/')) unauthorizedHandler?.();
    }
    return Promise.reject(error);
  },
);
