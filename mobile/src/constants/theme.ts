/**
 * GymSync unified mobile theme tokens — synced with frontend/src/styles/unified.css.
 */

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#0f172a',
    textSecondary: '#475569',
    textMuted: '#64748b',
    background: '#f8fafc',
    backgroundElement: '#ffffff',
    backgroundPanel: '#ffffff',
    backgroundSidebar: '#ffffff',
    backgroundSelected: '#e2e8f0',
    cardLight: '#f1f5f9',
    inputBg: '#f8fafc',
    border: '#e2e8f0',
    inputBorder: '#cbd5e1',
    primary: '#2563eb',
    primaryHover: '#1d4ed8',
    primarySoft: 'rgba(37, 99, 235, 0.10)',
    secondary: '#0284c7',
    success: '#10b981',
    successSoft: 'rgba(16, 185, 129, 0.12)',
    warning: '#f59e0b',
    warningSoft: 'rgba(245, 158, 11, 0.14)',
    danger: '#ef4444',
    dangerSoft: 'rgba(239, 68, 68, 0.12)',
    purple: '#8b5cf6',
    purpleSoft: 'rgba(139, 92, 246, 0.12)',
    cyan: '#06b6d4',
    cyanSoft: 'rgba(6, 182, 212, 0.12)',
    overlay: 'rgba(15, 23, 42, 0.55)',
    glassBg: 'rgba(255, 255, 255, 0.94)',
  },
  dark: {
    text: '#f8fafc',
    textSecondary: '#94a3b8',
    textMuted: '#64748b',
    background: '#090b10',
    backgroundElement: '#11141b',
    backgroundPanel: '#0f131a',
    backgroundSidebar: '#0d1017',
    backgroundSelected: '#1e2430',
    cardLight: 'rgba(255, 255, 255, 0.05)',
    inputBg: '#161b26',
    border: 'rgba(255, 255, 255, 0.09)',
    inputBorder: 'rgba(255, 255, 255, 0.14)',
    primary: '#2563eb',
    primaryHover: '#1d4ed8',
    primarySoft: 'rgba(37, 99, 235, 0.14)',
    secondary: '#0ea5e9',
    success: '#10b981',
    successSoft: 'rgba(16, 185, 129, 0.14)',
    warning: '#f59e0b',
    warningSoft: 'rgba(245, 158, 11, 0.14)',
    danger: '#ef4444',
    dangerSoft: 'rgba(239, 68, 68, 0.14)',
    purple: '#a855f7',
    purpleSoft: 'rgba(168, 85, 247, 0.14)',
    cyan: '#06b6d4',
    cyanSoft: 'rgba(6, 182, 212, 0.14)',
    overlay: 'rgba(0, 0, 0, 0.72)',
    glassBg: 'rgba(17, 20, 27, 0.92)',
  },
} as const;

export type ThemeColors = (typeof Colors)['light'] | (typeof Colors)['dark'];
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
