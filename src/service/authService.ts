import { isAxiosError } from 'axios';
import api, { buildApiUrl, type AuthProvider } from './api';

export type UserProfile = {
  displayName?: string;
  bio?: string;
};

export type AuthUser = {
  id: string;
  username: string;
  email: string;
  role: string;
  createdAt?: string;
  profile?: UserProfile | null;
};

type LegacyAuthResult = { user: AuthUser; token: string };

export async function getAuthProvider(): Promise<AuthProvider> {
  try {
    const { data } = await api.get<{ provider: AuthProvider }>('/auth/config', { timeout: 8000 });
    if (data.provider === 'casdoor' || data.provider === 'legacy') return data.provider;
    throw new Error('Unknown authentication provider.');
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return 'legacy';
    throw error;
  }
}

export function getAuthReturnPath(value: string | null): string {
  if (!value?.startsWith('/') || value.length > 2048 || !URL.canParse(value, window.location.origin)) {
    return '/';
  }
  const url = new URL(value, window.location.origin);
  if (
    url.origin !== window.location.origin ||
    url.pathname.startsWith('//') ||
    /^\/(login|register)\/?$/i.test(url.pathname)
  ) return '/';
  return url.pathname + url.search + url.hash;
}

export function buildAuthStartUrl(mode: 'login' | 'register', returnTo: string): string {
  const url = new URL(buildApiUrl(`/auth/${mode}`), window.location.origin);
  url.searchParams.set('returnTo', returnTo);
  return url.href;
}

export function login(payload: { email: string; password: string }) {
  return api.post<LegacyAuthResult>('/auth/login', payload);
}

export function register(payload: { username: string; email: string; password: string }) {
  return api.post<LegacyAuthResult>('/auth/register', payload);
}

export function getCurrentUser() {
  return api.get<{ user: AuthUser }>('/auth/me');
}

export function signOut() {
  return api.post<{ redirectUrl: string }>('/auth/logout');
}

export function updateProfile(payload: UserProfile) {
  return api.put<{ profile: UserProfile | null }>('/auth/profile', payload);
}
