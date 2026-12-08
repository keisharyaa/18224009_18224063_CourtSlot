import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { setUnauthorizedHandler } from '@/services/api';
import { clearToken, setStoredUser, setToken } from '@/services/token';
import * as authApi from './api';
import type { LoginInput, RegisterInput, SessionUser } from './types';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: AuthStatus;
  user: SessionUser | null;
  signIn: (input: LoginInput) => Promise<void>;
  signUp: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
let startupSessionCleanup: Promise<void> | null = null;

function clearStartupSession(): Promise<void> {
  startupSessionCleanup ??= clearToken();
  return startupSessionCleanup;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<SessionUser | null>(null);

  const signOut = useCallback(async () => {
    await clearToken();
    setUser(null);
    setStatus('signedOut');
  }, []);

  useEffect(() => {
    let alive = true;
    // Chosen app behavior: require a fresh login on every cold start.
    void clearStartupSession().then(() => {
      if (!alive) return;
      setUser(null);
      setStatus('signedOut');
    });
    setUnauthorizedHandler(() => {
      void signOut();
    });
    return () => {
      alive = false;
      setUnauthorizedHandler(null);
    };
  }, [signOut]);

  const persist = useCallback(async (token: string, u: SessionUser) => {
    await setToken(token);
    await setStoredUser(u);
    setUser(u);
    setStatus('signedIn');
  }, []);

  const signIn = useCallback(
    async (input: LoginInput) => {
      const res = await authApi.login(input);
      await persist(res.access_token, res.user);
    },
    [persist],
  );

  const signUp = useCallback(
    async (input: RegisterInput) => {
      const res = await authApi.register(input);
      if ('access_token' in res) {
        await persist(res.access_token, res.user);
      } else {
        const loginRes = await authApi.login({ email: input.email, password: input.password });
        await persist(loginRes.access_token, loginRes.user);
      }
    },
    [persist],
  );

  const value = useMemo(() => ({ status, user, signIn, signUp, signOut }), [status, user, signIn, signUp, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam <AuthProvider>');
  return ctx;
}
