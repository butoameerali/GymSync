import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  clearAuthStorage,
  getStoredToken,
  getTrustedDeviceToken,
  ONBOARDING_COMPLETED_KEY,
  ONBOARDING_DISMISSED_KEY,
  setStoredToken,
  setTrustedDeviceToken,
  setUnauthorizedHandler,
  USER_INFO_STORAGE_KEY,
  USER_NAME_STORAGE_KEY,
  USER_ROLE_STORAGE_KEY,
} from '../services/api';

export interface AuthUser {
  _id?: string;
  id?: string;
  name: string;
  email?: string;
  role: string;
  profilePic?: string;
  points?: number;
  streak?: number;
  workoutCount?: number;
  city?: string;
  country?: string;
  isVerified?: boolean;
  emailVerified?: boolean;
  twoFactorEnabled?: boolean;
  twoFactorMode?: 'trusted_device' | 'every_login';
  disclaimerAcceptedAt?: string | null;
  bioData?: Record<string, unknown>;
  cardSettings?: Record<string, unknown>;
  privacySettings?: Record<string, unknown>;
  gymId?: string;
  gymName?: string;
  isGuest?: boolean;
  [key: string]: unknown;
}

export interface AuthResponse extends Partial<AuthUser> {
  token?: string;
  requiresOtp?: boolean;
  requiresSignupOtp?: boolean;
  availableRoles?: string[];
  tempToken?: string;
  trustedDeviceToken?: string;
  canTrustDevice?: boolean;
  trustDurationDays?: number | null;
  resetToken?: string;
  message?: string;
}

export interface LoginOutcome {
  status: 'authenticated' | 'otp_required' | 'role_selection';
  email?: string;
  tempToken?: string;
  canTrustDevice?: boolean;
  trustDurationDays?: number | null;
  availableRoles?: string[];
  message?: string;
}

export interface RegisterOutcome {
  status: 'authenticated' | 'otp_required';
  email?: string;
  role?: string;
  message?: string;
}

interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  userName: string;
  role: string;
  isGuest: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  needsDisclaimer: boolean;
  showOnboarding: boolean;
  setShowOnboarding: (v: boolean) => void;
  login: (email: string, password: string, selectedRole?: string) => Promise<LoginOutcome>;
  verifyLoginOtp: (params: {
    email: string;
    otp: string;
    tempToken: string;
    trustThisDevice?: boolean;
    role?: string;
  }) => Promise<void>;
  resendLoginOtp: (params: { email: string; tempToken: string; role?: string }) => Promise<AuthResponse>;
  register: (name: string, email: string, password: string, role?: string) => Promise<RegisterOutcome>;
  verifySignupOtp: (params: { email: string; otp: string; role?: string }) => Promise<void>;
  resendSignupOtp: (params: { email: string; role?: string }) => Promise<AuthResponse>;
  forgotPassword: (email: string, role?: string) => Promise<AuthResponse>;
  verifyResetOtp: (email: string, otp: string, role?: string) => Promise<AuthResponse>;
  resetPassword: (email: string, newPassword: string, resetToken: string, role?: string) => Promise<AuthResponse>;
  setSessionFromAuthData: (data: AuthResponse) => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
  acceptDisclaimer: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
  skipOnboarding: () => Promise<void>;
  continueAsGuest: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userName, setUserName] = useState<string>('Guest User');
  const [role, setRole] = useState<string>('guest');
  const [isLoading, setIsLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const persistSession = useCallback(async (newToken: string | null, userObj: AuthUser | null) => {
    const resolvedName = userObj?.name || 'Guest User';
    const resolvedRole = userObj?.role || (newToken ? 'User' : 'guest');
    await setStoredToken(newToken);
    await AsyncStorage.setItem(USER_NAME_STORAGE_KEY, resolvedName);
    await AsyncStorage.setItem(USER_ROLE_STORAGE_KEY, resolvedRole);
    if (userObj) {
      await AsyncStorage.setItem(USER_INFO_STORAGE_KEY, JSON.stringify(userObj));
    } else {
      await AsyncStorage.removeItem(USER_INFO_STORAGE_KEY);
    }
    setToken(newToken);
    setUser(userObj);
    setUserName(resolvedName);
    setRole(resolvedRole);
  }, []);

  const logout = useCallback(async () => {
    await clearAuthStorage();
    setToken(null);
    setUser(null);
    setUserName('Guest User');
    setRole('guest');
    setShowOnboarding(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout().catch(() => {});
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const checkOnboarding = useCallback(async (userObj: AuthUser | null) => {
    if (!userObj || userObj.role === 'guest') {
      setShowOnboarding(false);
      return;
    }
    const norm = String(userObj.role || '').toLowerCase().replace(/[\s_]/g, '');
    if (norm !== 'user' && norm !== 'member') {
      setShowOnboarding(false);
      return;
    }
    const [done, dismissed] = await Promise.all([
      AsyncStorage.getItem(ONBOARDING_COMPLETED_KEY),
      AsyncStorage.getItem(ONBOARDING_DISMISSED_KEY),
    ]);
    setShowOnboarding(done !== 'true' && dismissed !== 'true');
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    const currentToken = await getStoredToken();
    if (!currentToken) return null;
    try {
      const data = await apiRequest<AuthUser>('/auth/me', { skipAuthRedirect: true });
      if (data && (data.name || data._id)) {
        const merged: AuthUser = { ...data, name: data.name || userName, role: data.role || role };
        setUser(merged);
        setUserName(merged.name);
        setRole(merged.role);
        await Promise.all([
          AsyncStorage.setItem(USER_INFO_STORAGE_KEY, JSON.stringify(merged)),
          AsyncStorage.setItem(USER_NAME_STORAGE_KEY, merged.name),
          AsyncStorage.setItem(USER_ROLE_STORAGE_KEY, merged.role),
        ]);
        return merged;
      }
      return null;
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 401 || status === 404) {
        await logout();
      }
      return null;
    }
  }, [logout, role, userName]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [storedToken, storedName, storedRole, storedInfo] = await Promise.all([
          getStoredToken(),
          AsyncStorage.getItem(USER_NAME_STORAGE_KEY),
          AsyncStorage.getItem(USER_ROLE_STORAGE_KEY),
          AsyncStorage.getItem(USER_INFO_STORAGE_KEY),
        ]);
        if (!active) return;

        let parsedUser: AuthUser | null = null;
        if (storedInfo) {
          try {
            parsedUser = JSON.parse(storedInfo) as AuthUser;
          } catch {
            parsedUser = null;
          }
        }

        if (storedToken) {
          const initialUser: AuthUser = parsedUser || {
            name: storedName || 'Member',
            role: storedRole || 'User',
          };
          setToken(storedToken);
          setUser(initialUser);
          setUserName(initialUser.name);
          setRole(initialUser.role);
          apiRequest<AuthUser>('/auth/me', { skipAuthRedirect: true })
            .then(async (fresh) => {
              if (!active || !fresh?.name) return;
              const merged: AuthUser = {
                ...fresh,
                name: fresh.name,
                role: fresh.role || initialUser.role,
              };
              setUser(merged);
              setUserName(merged.name);
              setRole(merged.role);
              await AsyncStorage.setItem(USER_INFO_STORAGE_KEY, JSON.stringify(merged));
              await AsyncStorage.setItem(USER_NAME_STORAGE_KEY, merged.name);
              await AsyncStorage.setItem(USER_ROLE_STORAGE_KEY, merged.role);
              await checkOnboarding(merged);
            })
            .catch(async (err) => {
              const status = (err as { status?: number })?.status;
              if (active && (status === 401 || status === 404)) {
                await logout();
              }
            });
        } else if (storedRole === 'guest') {
          setToken(null);
          setUser({ name: 'Guest User', role: 'guest', isGuest: true });
          setUserName('Guest User');
          setRole('guest');
        } else {
          setToken(null);
          setUser(null);
          setUserName('Guest User');
          setRole('guest');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [checkOnboarding, logout]);

  const setSessionFromAuthData = useCallback(
    async (data: AuthResponse) => {
      if (!data.token) {
        throw new Error(data.message || 'Authentication token missing');
      }
      const userObj: AuthUser = {
        ...data,
        _id: data._id || data.id,
        name: data.name || 'Member',
        role: data.role || 'User',
      };
      await persistSession(data.token, userObj);
      await checkOnboarding(userObj);
    },
    [checkOnboarding, persistSession]
  );

  const login = useCallback(
    async (email: string, password: string, selectedRole?: string): Promise<LoginOutcome> => {
      const cleanEmail = email.trim().toLowerCase();
      const storedDeviceToken = await getTrustedDeviceToken(cleanEmail);
      const data = await apiRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: cleanEmail,
          password,
          ...(selectedRole ? { role: selectedRole } : {}),
          ...(storedDeviceToken ? { deviceToken: storedDeviceToken } : {}),
        }),
      });

      if (Array.isArray(data.availableRoles) && data.availableRoles.length > 0) {
        return {
          status: 'role_selection',
          email: cleanEmail,
          availableRoles: data.availableRoles,
          message: data.message,
        };
      }

      if (data.requiresOtp) {
        return {
          status: 'otp_required',
          email: data.email || cleanEmail,
          tempToken: data.tempToken || '',
          canTrustDevice: data.canTrustDevice !== false,
          trustDurationDays: data.trustDurationDays ?? null,
          message: data.message,
        };
      }

      await setSessionFromAuthData(data);
      return { status: 'authenticated' };
    },
    [setSessionFromAuthData]
  );

  const verifyLoginOtp = useCallback(
    async ({
      email,
      otp,
      tempToken,
      trustThisDevice = false,
      role: selectedRole,
    }: {
      email: string;
      otp: string;
      tempToken: string;
      trustThisDevice?: boolean;
      role?: string;
    }) => {
      const cleanEmail = email.trim().toLowerCase();
      const data = await apiRequest<AuthResponse>('/auth/verify-login-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: cleanEmail,
          otp: otp.trim(),
          tempToken,
          trustThisDevice,
          ...(selectedRole ? { role: selectedRole } : {}),
        }),
      });
      if (data.trustedDeviceToken) {
        await setTrustedDeviceToken(cleanEmail, data.trustedDeviceToken);
      }
      await setSessionFromAuthData(data);
    },
    [setSessionFromAuthData]
  );

  const resendLoginOtp = useCallback(
    async ({ email, tempToken, role: selectedRole }: { email: string; tempToken: string; role?: string }) => {
      return apiRequest<AuthResponse>('/auth/resend-login-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          tempToken,
          ...(selectedRole ? { role: selectedRole } : {}),
        }),
      });
    },
    []
  );

  const register = useCallback(
    async (
      name: string,
      email: string,
      password: string,
      selectedRole = 'User'
    ): Promise<RegisterOutcome> => {
      const cleanEmail = email.trim().toLowerCase();
      const data = await apiRequest<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: cleanEmail,
          password,
          role: selectedRole,
        }),
      });
      if (data.token) {
        await setSessionFromAuthData(data);
        return { status: 'authenticated' };
      }
      return {
        status: 'otp_required',
        email: data.email || cleanEmail,
        role: selectedRole,
        message: data.message,
      };
    },
    [setSessionFromAuthData]
  );

  const verifySignupOtp = useCallback(
    async ({ email, otp, role: selectedRole }: { email: string; otp: string; role?: string }) => {
      const data = await apiRequest<AuthResponse>('/auth/verify-signup-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
          ...(selectedRole ? { role: selectedRole } : {}),
        }),
      });
      await setSessionFromAuthData(data);
    },
    [setSessionFromAuthData]
  );

  const resendSignupOtp = useCallback(
    async ({ email, role: selectedRole }: { email: string; role?: string }) => {
      return apiRequest<AuthResponse>('/auth/resend-signup-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          ...(selectedRole ? { role: selectedRole } : {}),
        }),
      });
    },
    []
  );

  const forgotPassword = useCallback(async (email: string, selectedRole?: string) => {
    return apiRequest<AuthResponse>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        ...(selectedRole ? { role: selectedRole } : {}),
      }),
    });
  }, []);

  const verifyResetOtp = useCallback(async (email: string, otp: string, selectedRole?: string) => {
    return apiRequest<AuthResponse>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        ...(selectedRole ? { role: selectedRole } : {}),
      }),
    });
  }, []);

  const resetPassword = useCallback(
    async (email: string, newPassword: string, resetToken: string, selectedRole?: string) => {
      return apiRequest<AuthResponse>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          newPassword,
          resetToken,
          ...(selectedRole ? { role: selectedRole } : {}),
        }),
      });
    },
    []
  );

  const acceptDisclaimer = useCallback(async () => {
    await apiRequest('/users/accept-disclaimer', { method: 'POST', body: JSON.stringify({}) });
    const nowIso = new Date().toISOString();
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, disclaimerAcceptedAt: nowIso };
      AsyncStorage.setItem(USER_INFO_STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  }, []);

  const completeOnboarding = useCallback(async () => {
    await Promise.all([
      AsyncStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true'),
      AsyncStorage.setItem(ONBOARDING_DISMISSED_KEY, 'true'),
    ]);
    setShowOnboarding(false);
  }, []);

  const skipOnboarding = useCallback(async () => {
    await Promise.all([
      AsyncStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true'),
      AsyncStorage.setItem(ONBOARDING_DISMISSED_KEY, 'true'),
    ]);
    setShowOnboarding(false);
  }, []);

  const continueAsGuest = useCallback(async () => {
    await persistSession(null, { name: 'Guest User', role: 'guest', isGuest: true });
    setShowOnboarding(false);
  }, [persistSession]);

  const isGuest = role === 'guest' && !token;
  const isAuthenticated = Boolean(token) || role === 'guest';
  const normRole = String(role || '').toLowerCase().replace(/[\s_]/g, '');
  const isConsumer = normRole === 'user' || normRole === 'member';
  const needsDisclaimer = Boolean(
    token && user && isConsumer && !user.disclaimerAcceptedAt && !isGuest
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        userName,
        role,
        isGuest,
        isAuthenticated,
        isLoading,
        needsDisclaimer,
        showOnboarding,
        setShowOnboarding,
        login,
        verifyLoginOtp,
        resendLoginOtp,
        register,
        verifySignupOtp,
        resendSignupOtp,
        forgotPassword,
        verifyResetOtp,
        resetPassword,
        setSessionFromAuthData,
        refreshUser,
        acceptDisclaimer,
        completeOnboarding,
        skipOnboarding,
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
