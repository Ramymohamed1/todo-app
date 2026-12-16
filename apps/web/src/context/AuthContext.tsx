import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as authApi from '../api/auth';
import { getRefreshToken, onSessionExpiredChange, setSession } from '../api/client';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Rebuilds this visitor's own sample data. Guests only. */
  resetData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const restore = async () => {
      try {
        if (localStorage.getItem('todo.accessToken')) {
          try {
            const response = await authApi.me();
            if (!cancelled) setUser(response.user);
            return;
          } catch {
            setSession(null);
          }
        }

        // No session yet: this visitor gets their own account and board, seeded
        // on the server. Nobody has to sign in to look around.
        try {
          const response = await authApi.createGuest();
          setSession({ accessToken: response.accessToken, refreshToken: response.refreshToken });
          if (!cancelled) setUser(response.user);
        } catch {
          // The sign-in page stays as the fallback when the API cannot be reached.
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void restore();
    onSessionExpiredChange(() => setUser(null));

    return () => {
      cancelled = true;
      onSessionExpiredChange(null);
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const response = await authApi.login(email, password);
    setSession({ accessToken: response.accessToken, refreshToken: response.refreshToken });
    setUser(response.user);
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const response = await authApi.register(name, email, password);
    setSession({ accessToken: response.accessToken, refreshToken: response.refreshToken });
    setUser(response.user);
  }, []);

  const signOut = useCallback(async () => {
    const token = getRefreshToken();
    try {
      if (token) await authApi.logout(token);
    } finally {
      setSession(null);
      setUser(null);
    }
  }, []);

  const resetData = useCallback(async () => {
    await authApi.resetGuest();
  }, []);

  const value = useMemo(
    () => ({ user, loading, signIn, signUp, signOut, resetData }),
    [user, loading, signIn, signUp, signOut, resetData],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
