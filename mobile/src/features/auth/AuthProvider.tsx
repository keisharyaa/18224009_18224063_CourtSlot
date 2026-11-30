import axios from 'axios';
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loginRequest, registerRequest } from './authService';
import type { ApiErrorResponse, LoginPayload, RegisterPayload } from './types';
import { setUnauthorizedHandler } from '@/services/http/client';
import { httpClient } from '@/services/http/client';
import { tokenStorage } from '@/services/storage/tokenStorage';

type AuthContextValue = {
  isAuthenticated: boolean;
  isRestoring: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function getAuthError(error: unknown, fallback: string) {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    if (!error.response) return 'Tidak dapat terhubung ke server. Periksa koneksi dan alamat backend.';
    const data = error.response.data;
    if (data?.error?.code === 'INVALID_CREDENTIALS') return 'Email atau password salah.';
    if (data?.error?.code === 'EMAIL_IN_USE') return 'Email sudah terdaftar. Silakan masuk.';
    if (data?.error?.code === 'SOURCE_UNAVAILABLE') return 'Layanan autentikasi sedang tidak tersedia. Coba lagi nanti.';
    if (error.response.status === 404) return 'Endpoint autentikasi tidak ditemukan di backend. Periksa versi dan route API yang terpasang.';
    if (error.response.status === 502 || error.response.status === 504) return 'Gateway tidak berhasil meneruskan permintaan ke backend. Periksa proxy atau tunnel STB.';
    if (error.response.status === 401) return 'Sesi berakhir. Silakan masuk kembali.';
    if (error.response.status === 422) {
      const detail = data?.detail;
      if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
      if (typeof detail === 'string') return detail;
      return 'Periksa kembali data yang dimasukkan.';
    }
    if (data?.error?.message) return data.error.message;
    return fallback;
  }
  return fallback;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [token, setToken] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);

  useEffect(() => {
    let active = true;
    tokenStorage.get()
      .then(async (storedToken) => {
        if (!storedToken) {
          if (active) setToken(null);
          return;
        }
        try {
          await httpClient.get('/api/v1/reservations/me');
          if (active) setToken(storedToken);
        } catch (error) {
          if (axios.isAxiosError(error) && error.response?.status === 401) {
            await tokenStorage.clear();
            if (active) setToken(null);
          } else if (active) {
            // Preserve the saved session while the backend is unreachable.
            setToken(storedToken);
          }
        }
      })
      .catch(() => { if (active) setToken(null); })
      .finally(() => { if (active) setIsRestoring(false); });
    return () => { active = false; };
  }, []);

  const logout = useCallback(async () => {
    try { await tokenStorage.clear(); } catch { /* Keep logout available if secure storage fails. */ }
    setToken(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => { void logout(); });
    return () => setUnauthorizedHandler(undefined);
  }, [logout]);

  const login = useCallback(async (payload: LoginPayload) => {
    const result = await loginRequest(payload);
    await tokenStorage.set(result.access_token);
    setToken(result.access_token);
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    await registerRequest(payload);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    isAuthenticated: Boolean(token),
    isRestoring,
    login,
    register,
    logout,
  }), [token, isRestoring, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
