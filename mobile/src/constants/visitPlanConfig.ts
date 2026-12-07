import { Platform } from 'react-native';

const configuredBaseUrl = process.env.EXPO_PUBLIC_INTEGRATOR_BASE_URL?.trim();
const localBaseUrl = Platform.OS === 'android' ? 'http://10.0.2.2:8100' : 'http://127.0.0.1:8100';

export const INTEGRATOR_BASE_URL = (configuredBaseUrl || localBaseUrl).replace(/\/$/, '');
