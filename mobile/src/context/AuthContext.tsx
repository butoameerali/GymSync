import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  getStoredToken,
  setStoredToken,
  USER_NAME_STORAGE_KEY,
  USER_ROLE_STORAGE_KEY,
} from '../services/api';

interface AuthResponse {
  token?: string;
  _id?: string;
  name?: string;
  email?: string;
  role?: string;
  requiresOtp?: boolean;
  message?: string;
}

interface AuthContextValue {
  token: string | null;
  userName: string;
  role: string;
  isGuest: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  continueAsGuest: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('Guest User');
  const [role, setRole] = useState<string>('guest');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [storedToken, storedName, storedRole] = await Promise.all([
          getStoredToken(),
          AsyncStorage.getItem(USER_NAME_STORAGE_KEY),
          AsyncStorage.getItem(USER_ROLE_STORAGE_KEY),
        ]);
        if (!active) return;
        setToken(storedToken);
        setUserName(storedName || 'Guest User');
        setRole(storedRole || (storedToken ? 'User' : 'guest'));
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const persistSession = useCallback(async (newToken: string | null, name: string, newRole: string) => {
    await setStoredToken(newToken);
    await AsyncStorage.setItem(USER_NAME_STORAGE_KEY, name);
    await AsyncStorage.setItem(USER_ROLE_STORAGE_KEY, newRole);
    setToken(newToken);
    setUserName(name);
    setRole(newRole);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await apiRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (data.requiresOtp) {
        throw new Error(data.message || '2FA OTP verification is required. Please verify on web.');
      }
      if (!data.token || !data.name) {
        throw new Error(data.message || 'Invalid login response');
      }
      await persistSession(data.token, data.name, data.role || 'User');
    },
    [persistSession]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const data = await apiRequest<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      });
      if (!data.token) {
        throw new Error(data.message || 'Account created. Please verify email / login.');
      }
      await persistSession(data.token, data.name || name.trim(), data.role || 'User');
    },
    [persistSession]
  );

  const continueAsGuest = useCallback(async () => {
    await persistSession(null, 'Guest User', 'guest');
  }, [persistSession]);

  const logout = useCallback(async () => {
    await setStoredToken(null);
    await Promise.all([
      AsyncStorage.removeItem(USER_NAME_STORAGE_KEY),
      AsyncStorage.removeItem(USER_ROLE_STORAGE_KEY),
    ]);
    setToken(null);
    setUserName('Guest User');
    setRole('guest');
  }, []);

  const isGuest = role === 'guest' && !token;
  const isAuthenticated = Boolean(token) || role === 'guest';

  return (
    <AuthContext.Provider
      value={{
        token,
        userName,
        role,
        isGuest,
        isAuthenticated,
        isLoading,
        login,
        register,
        continueAsGuest,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
