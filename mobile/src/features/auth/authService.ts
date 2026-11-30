import { httpClient } from '@/services/http/client';
import type { LoginPayload, LoginResponse, RegisterPayload, RegisterResponse } from './types';

export async function loginRequest(payload: LoginPayload) {
  const response = await httpClient.post<LoginResponse>('/api/v1/auth/login', payload);
  return response.data;
}

export async function registerRequest(payload: RegisterPayload) {
  const response = await httpClient.post<RegisterResponse>('/api/v1/auth/register', payload);
  return response.data;
}
