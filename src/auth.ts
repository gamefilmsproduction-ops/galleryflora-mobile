import { Platform } from 'react-native';

export type AccountType = 'buyer' | 'vendor' | 'admin';

export type JwtTokenResponse = {
  token: string;
  user_email?: string;
  user_nicename?: string;
  user_display_name?: string;
};

export type AuthenticatedUser = {
  id: number;
  username: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  roles: string[];
  accountType: AccountType;
  isVendor: boolean;
};

export type DokanStore = {
  id: number;
  name: string;
  url: string;
};

export type AuthSession = {
  token: string;
  user: AuthenticatedUser;
  store: DokanStore | null;
};

export type AuthErrorCode = 'invalidCredentials' | 'network' | 'server' | 'invalidResponse' | 'sessionExpired';

export class AuthError extends Error {
  readonly code: AuthErrorCode;
  readonly status?: number;

  constructor(code: AuthErrorCode, status?: number) {
    super(code);
    this.name = 'AuthError';
    this.code = code;
    this.status = status;
  }
}

const WORDPRESS_BASE_URL = 'https://galleryflora.eu';
const TOKEN_ENDPOINT = `${WORDPRESS_BASE_URL}/wp-json/jwt-auth/v1/token`;
const ME_ENDPOINT = `${WORDPRESS_BASE_URL}/wp-json/galleryflora/v1/me`;
const TOKEN_STORAGE_KEY = '@galleryflora/auth-token';

const accountTypes: AccountType[] = ['buyer', 'vendor', 'admin'];

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : null;
}

function isAccountType(value: unknown): value is AccountType {
  return typeof value === 'string' && accountTypes.includes(value as AccountType);
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new AuthError('invalidResponse', response.status);
  }
}

async function requestJson(url: string, init: RequestInit, requestKind: 'token' | 'me'): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new AuthError('network');
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new AuthError(requestKind === 'me' ? 'sessionExpired' : 'invalidCredentials', response.status);
    }
    throw new AuthError(response.status >= 500 ? 'server' : 'invalidResponse', response.status);
  }

  return readJson(response);
}

async function secureStore() {
  return import('expo-secure-store');
}

export async function readAuthToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  }
  const store = await secureStore();
  return store.getItemAsync(TOKEN_STORAGE_KEY);
}

export async function saveAuthToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.sessionStorage) window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    return;
  }
  const store = await secureStore();
  await store.setItemAsync(TOKEN_STORAGE_KEY, token, { keychainAccessible: store.AFTER_FIRST_UNLOCK });
}

export async function clearAuthToken(): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.sessionStorage) window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    return;
  }
  const store = await secureStore();
  await store.deleteItemAsync(TOKEN_STORAGE_KEY);
}

function normalizeMeResponse(value: unknown): { user: AuthenticatedUser; store: DokanStore | null } {
  const body = asRecord(value);
  const rawUser = asRecord(body?.user);
  if (body?.success !== true || !rawUser || !isAccountType(rawUser.account_type)) {
    throw new AuthError('invalidResponse');
  }

  const id = typeof rawUser.id === 'number' ? rawUser.id : Number(rawUser.id);
  const username = typeof rawUser.username === 'string' ? rawUser.username : '';
  const email = typeof rawUser.email === 'string' ? rawUser.email : '';
  const displayName = typeof rawUser.display_name === 'string' ? rawUser.display_name : username;
  if (!Number.isFinite(id) || !username || !email || !displayName) throw new AuthError('invalidResponse');

  const rawRoles = Array.isArray(rawUser.roles) ? rawUser.roles.filter((role): role is string => typeof role === 'string') : [];
  const rawStore = asRecord(body?.store);
  const storeId = rawStore ? (typeof rawStore.id === 'number' ? rawStore.id : Number(rawStore.id)) : NaN;
  const store = rawStore && Number.isFinite(storeId) && typeof rawStore.name === 'string' && typeof rawStore.url === 'string'
    ? { id: storeId, name: rawStore.name, url: rawStore.url }
    : null;

  return {
    user: {
      id,
      username,
      email,
      displayName,
      avatarUrl: typeof rawUser.avatar_url === 'string' ? rawUser.avatar_url : null,
      roles: rawRoles,
      accountType: rawUser.account_type,
      isVendor: rawUser.is_vendor === true || rawUser.account_type === 'vendor',
    },
    store,
  };
}

export async function getCurrentUser(token: string): Promise<{ user: AuthenticatedUser; store: DokanStore | null }> {
  const value = await requestJson(ME_ENDPOINT, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  }, 'me');
  return normalizeMeResponse(value);
}

export async function signInRequest(username: string, password: string): Promise<AuthSession> {
  const value = await requestJson(TOKEN_ENDPOINT, {
    body: JSON.stringify({ username, password }),
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    method: 'POST',
  }, 'token');
  const body = asRecord(value);
  if (!body || typeof body.token !== 'string' || !body.token) throw new AuthError('invalidResponse');

  const token = body.token;
  await saveAuthToken(token);
  try {
    const currentUser = await getCurrentUser(token);
    return { token, ...currentUser };
  } catch (error) {
    await clearAuthToken();
    throw error;
  }
}

export function authErrorMessage(error: unknown): string {
  if (!(error instanceof AuthError)) return 'We could not sign you in right now. Please try again.';
  switch (error.code) {
    case 'invalidCredentials': return 'The username or password is incorrect.';
    case 'network': return 'Connection problem. Check your internet connection and try again.';
    case 'server': return 'GalleryFlora is temporarily unavailable. Please try again shortly.';
    case 'sessionExpired': return 'Your session has expired. Please sign in again.';
    default: return 'We could not sign you in right now. Please try again.';
  }
}
