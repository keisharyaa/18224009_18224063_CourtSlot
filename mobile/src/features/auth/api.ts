import { USE_MOCK } from '@/constants/config';
import { coreApi } from '@/services/api';
import { mockServer } from '@/services/mock/server';
import type { AuthResponse, LoginInput, RegisterInput, SessionUser } from './types';

/** POST /api/v1/auth/login */
export function login(input: LoginInput): Promise<AuthResponse> {
  if (USE_MOCK) return mockServer.login(input);
  return coreApi.post<AuthResponse>('/auth/login', { email: input.email.trim(), password: input.password }, { auth: false });
}

/** POST /api/v1/auth/register returns a user; Core login then creates the session. */
export async function register(input: RegisterInput): Promise<AuthResponse | { user: SessionUser }> {
  if (USE_MOCK) return mockServer.register(input);
  const user = await coreApi.post<SessionUser>(
    '/auth/register',
    { name: input.name.trim(), email: input.email.trim(), password: input.password },
    { auth: false },
  );
  return { user };
}
