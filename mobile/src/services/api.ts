import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

function resolveApiBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/+$/, '');
  }
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    return 'http://localhost:5000/api';
  }
  return 'https://gymsycn.vercel.app/api';
}

export const API_BASE_URL = resolveApiBaseUrl();
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export const TOKEN_STORAGE_KEY = 'gymsync_token';
export const USER_NAME_STORAGE_KEY = 'gymsync_user_name';
export const USER_ROLE_STORAGE_KEY = 'gymsync_role';
export const USER_INFO_STORAGE_KEY = 'gymsync_user_info';
export const ONBOARDING_COMPLETED_KEY = 'gymsync_onboarding_completed';
export const ONBOARDING_DISMISSED_KEY = 'gymsync_onboarding_dismissed';

const DEFAULT_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=600&auto=format&fit=crop';

export function resolveMediaUrl(url?: string | null): string {
  if (!url || typeof url !== 'string' || !url.trim()) return '';
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) return trimmed;
  if (trimmed.startsWith('/')) return `${API_ORIGIN}${trimmed}`;
  return trimmed;
}

export function getSafeImageUrl(url?: string | null, fallback = DEFAULT_FALLBACK_IMAGE): string {
  if (!url || typeof url !== 'string' || !url.trim()) return fallback;
  const trimmed = url.trim();
  if (
    trimmed.includes('localhost:5000') ||
    trimmed.includes('/uploads/photo-')
  ) {
    return fallback;
  }
  if (trimmed.startsWith('/uploads/')) {
    return `${API_ORIGIN}${trimmed}`;
  }
  return resolveMediaUrl(trimmed) || fallback;
}

async function readSecret(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(key);
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return AsyncStorage.getItem(key);
  }
}

async function writeSecret(key: string, value: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    if (value) await AsyncStorage.setItem(key, value);
    else await AsyncStorage.removeItem(key);
    return;
  }
  try {
    if (value) await SecureStore.setItemAsync(key, value);
    else await SecureStore.deleteItemAsync(key);
  } catch {
    if (value) await AsyncStorage.setItem(key, value);
    else await AsyncStorage.removeItem(key);
  }
}

export async function getStoredToken(): Promise<string | null> {
  return readSecret(TOKEN_STORAGE_KEY);
}

export async function setStoredToken(token: string | null): Promise<void> {
  return writeSecret(TOKEN_STORAGE_KEY, token);
}

function trustedDeviceKey(email: string): string {
  return `gymsync_td_${email.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '_')}`;
}

export async function getTrustedDeviceToken(email: string): Promise<string | null> {
  if (!email?.trim()) return null;
  return readSecret(trustedDeviceKey(email));
}

export async function setTrustedDeviceToken(email: string, token: string | null): Promise<void> {
  if (!email?.trim()) return;
  return writeSecret(trustedDeviceKey(email), token);
}

export async function clearAuthStorage(): Promise<void> {
  await setStoredToken(null);
  await Promise.all([
    AsyncStorage.removeItem(USER_NAME_STORAGE_KEY),
    AsyncStorage.removeItem(USER_ROLE_STORAGE_KEY),
    AsyncStorage.removeItem(USER_INFO_STORAGE_KEY),
  ]);
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(fn: UnauthorizedHandler | null) {
  unauthorizedHandler = fn;
}

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(message: string, status = 500, data: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestInit & { skipAuthRedirect?: boolean } = {}
): Promise<T> {
  const token = await getStoredToken();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = /^https?:\/\//i.test(path) ? path : `${API_BASE_URL}${cleanPath}`;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text || 'Unexpected server response' };
  }

  if (!res.ok) {
    const msg = String(data.message || data.error || `Request failed (${res.status})`);
    if (
      res.status === 401 &&
      !options.skipAuthRedirect &&
      token &&
      /token|expired|unauthorized/i.test(msg) &&
      !cleanPath.includes('/auth/login')
    ) {
      unauthorizedHandler?.();
    }
    throw new ApiError(msg, res.status, data);
  }

  return data as T;
}

export const apiGet = <T = unknown>(path: string) => apiRequest<T>(path, { method: 'GET' });
export const apiPost = <T = unknown>(path: string, body?: unknown) =>
  apiRequest<T>(path, {
    method: 'POST',
    body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
  });
export const apiPut = <T = unknown>(path: string, body?: unknown) =>
  apiRequest<T>(path, {
    method: 'PUT',
    body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
  });
export const apiPatch = <T = unknown>(path: string, body?: unknown) =>
  apiRequest<T>(path, {
    method: 'PATCH',
    body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
  });
export const apiDelete = <T = unknown>(path: string, body?: unknown) =>
  apiRequest<T>(path, {
    method: 'DELETE',
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
