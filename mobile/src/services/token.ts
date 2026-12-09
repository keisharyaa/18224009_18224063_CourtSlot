import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** JWT bearer & profil sesi disimpan di SecureStore (Keychain / Keystore). */
const TOKEN_KEY = 'courtslot.access_token';
const USER_KEY = 'courtslot.session_user';

let memoryToken: string | null = null;
const webStore = () => typeof window !== 'undefined' ? window.localStorage : null;

export async function getToken(): Promise<string | null> {
  if (memoryToken) return memoryToken;
  if (Platform.OS === 'web') return webStore()?.getItem(TOKEN_KEY) ?? null;
  try {
    memoryToken = await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    memoryToken = null;
  }
  return memoryToken;
}

export async function setToken(token: string): Promise<void> {
  memoryToken = token;
  if (Platform.OS === 'web') { webStore()?.setItem(TOKEN_KEY, token); return; }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
  memoryToken = null;
  if (Platform.OS === 'web') { webStore()?.removeItem(TOKEN_KEY); webStore()?.removeItem(USER_KEY); return; }
  await Promise.allSettled([SecureStore.deleteItemAsync(TOKEN_KEY), SecureStore.deleteItemAsync(USER_KEY)]);
}

export async function getStoredUser<T>(): Promise<T | null> {
  try {
    if (Platform.OS === 'web') {
      const raw = webStore()?.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as T) : null;
    }
    const raw = await SecureStore.getItemAsync(USER_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function setStoredUser(user: unknown): Promise<void> {
  if (Platform.OS === 'web') { webStore()?.setItem(USER_KEY, JSON.stringify(user)); return; }
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
}
