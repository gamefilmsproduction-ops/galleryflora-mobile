import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import {
  authErrorMessage,
  AuthError,
  clearAuthToken,
  getCurrentUser,
  readAuthToken,
  signInRequest,
  type AccountType,
  type AuthenticatedUser,
  type DokanStore,
} from '@/src/auth';

type AuthContextValue = {
  token: string | null;
  user: AuthenticatedUser | null;
  store: DokanStore | null;
  accountType: AccountType | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  sessionError: string | null;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  restoreSession: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [store, setStore] = useState<DokanStore | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const clearSession = useCallback(async () => {
    await clearAuthToken();
    setToken(null);
    setUser(null);
    setStore(null);
  }, []);

  const restoreSession = useCallback(async () => {
    setIsLoading(true);
    setSessionError(null);
    try {
      const storedToken = await readAuthToken();
      if (!storedToken) return;
      const currentUser = await getCurrentUser(storedToken);
      setToken(storedToken);
      setUser(currentUser.user);
      setStore(currentUser.store);
    } catch (error) {
      if (error instanceof AuthError && (error.code === 'sessionExpired' || error.status === 401 || error.status === 403)) {
        await clearSession();
      } else {
        setSessionError(authErrorMessage(error));
      }
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    const restoreTimer = setTimeout(() => {
      void restoreSession();
    }, 0);
    return () => clearTimeout(restoreTimer);
  }, [restoreSession]);

  const signIn = useCallback(async (username: string, password: string) => {
    setIsLoading(true);
    setSessionError(null);
    try {
      const session = await signInRequest(username.trim(), password);
      setToken(session.token);
      setUser(session.user);
      setStore(session.store);
    } catch (error) {
      setSessionError(authErrorMessage(error));
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setIsLoading(true);
    try {
      await clearSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(() => ({
    accountType: user?.accountType ?? null,
    isAuthenticated: Boolean(token && user),
    isLoading,
    restoreSession,
    sessionError,
    signIn,
    signOut,
    store,
    token,
    user,
  }), [isLoading, restoreSession, sessionError, signIn, signOut, store, token, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider.');
  return value;
}
