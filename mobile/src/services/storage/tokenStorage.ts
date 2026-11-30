import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { ACCESS_TOKEN_STORAGE_KEY } from '@/constants/storage';

function webStorage() {
  return typeof window === 'undefined' ? undefined : window.sessionStorage;
}

export const tokenStorage = {
  get: () => Platform.OS === 'web'
    ? Promise.resolve(webStorage()?.getItem(ACCESS_TOKEN_STORAGE_KEY) ?? null)
    : SecureStore.getItemAsync(ACCESS_TOKEN_STORAGE_KEY),
  set: (token: string) => Platform.OS === 'web'
    ? Promise.resolve(webStorage()?.setItem(ACCESS_TOKEN_STORAGE_KEY, token))
    : SecureStore.setItemAsync(ACCESS_TOKEN_STORAGE_KEY, token),
  clear: () => Platform.OS === 'web'
    ? Promise.resolve(webStorage()?.removeItem(ACCESS_TOKEN_STORAGE_KEY))
    : SecureStore.deleteItemAsync(ACCESS_TOKEN_STORAGE_KEY),
};
