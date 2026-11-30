const configuredBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();

export const API_BASE_URL = (configuredBaseUrl || 'https://courtslot.stei.fun').replace(/\/+$/, '');
