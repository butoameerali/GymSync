import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Appearance, useColorScheme as useSystemColorScheme } from 'react-native';

type ThemePreference = 'light' | 'dark' | 'system';

interface ThemeContextValue {
  scheme: 'light' | 'dark';
  preference: ThemePreference;
  setThemePreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = 'gymsync_mobile_theme';

const ThemeModeContext = createContext<ThemeContextValue | null>(null);

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useSystemColorScheme();
  const [preference, setPreference] = useState<ThemePreference>('light');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'light' || saved === 'dark' || saved === 'system') {
          setPreference(saved);
        }
      })
      .catch(() => {});
  }, []);

  const scheme: 'light' | 'dark' =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

  const setThemePreference = (pref: ThemePreference) => {
    setPreference(pref);
    AsyncStorage.setItem(STORAGE_KEY, pref).catch(() => {});
    try {
      if (pref === 'light' || pref === 'dark') {
        Appearance.setColorScheme?.(pref);
      }
    } catch {
      // Ignore on web where Appearance.setColorScheme is unsupported
    }
  };

  const toggleTheme = () => {
    setThemePreference(scheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <ThemeModeContext.Provider value={{ scheme, preference, setThemePreference, toggleTheme }}>
      {children}
    </ThemeModeContext.Provider>
  );
}

export function useThemeMode(): ThemeContextValue {
  const ctx = useContext(ThemeModeContext);
  const systemScheme = useSystemColorScheme();
  if (!ctx) {
    const fallbackScheme = systemScheme === 'dark' ? 'dark' : 'light';
    return {
      scheme: fallbackScheme,
      preference: 'system',
      setThemePreference: () => {},
      toggleTheme: () => {},
    };
  }
  return ctx;
}
