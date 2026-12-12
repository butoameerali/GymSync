import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from '../services/api';

export type CardColorId =
  | 'gold'
  | 'obsidian'
  | 'emerald'
  | 'crimson'
  | 'platinum'
  | 'royal'
  | 'cyber'
  | 'rose';

export type CardDesignId = 'metallic' | 'glass' | 'carbon' | 'neon';

export interface CardSettings {
  color: CardColorId;
  design: CardDesignId;
  motto: string;
  showPowerRank: boolean;
  showStreak: boolean;
  showWorkouts: boolean;
  showXp: boolean;
  showPhysicalSpecs: boolean;
  showSocialCounts: boolean;
  showMotto: boolean;
  showPhotoRankBadge: boolean;
}

export interface CardColorTheme {
  id: CardColorId;
  name: string;
  swatch: string;
  surfaceBg: string;
  surfaceSecondary: string;
  borderColor: string;
  text: string;
  subText: string;
  pillBg: string;
  pillText: string;
  tileBg: string;
  tileBorder: string;
  btnBg: string;
  btnText: string;
  photoBg: string;
  isDark: boolean;
}

export let CARD_COLORS: CardColorTheme[] = [
  {
    id: 'gold',
    name: 'Gold',
    swatch: '#eab308',
    surfaceBg: '#e5b83b',
    surfaceSecondary: '#ca8a04',
    borderColor: '#fde047',
    text: '#1c1917',
    subText: '#44403c',
    pillBg: '#f5b924',
    pillText: '#1c1917',
    tileBg: 'rgba(255, 251, 235, 0.6)',
    tileBorder: 'rgba(180, 83, 9, 0.28)',
    btnBg: '#f59e0b',
    btnText: '#1c1917',
    photoBg: '#92400e',
    isDark: false,
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    swatch: '#3b82f6',
    surfaceBg: '#0f172a',
    surfaceSecondary: '#020617',
    borderColor: '#3b82f6',
    text: '#f8fafc',
    subText: '#cbd5e1',
    pillBg: '#2563eb',
    pillText: '#ffffff',
    tileBg: 'rgba(30, 41, 59, 0.78)',
    tileBorder: 'rgba(59, 130, 246, 0.36)',
    btnBg: '#3b82f6',
    btnText: '#ffffff',
    photoBg: '#0f172a',
    isDark: true,
  },
  {
    id: 'emerald',
    name: 'Emerald',
    swatch: '#10b981',
    surfaceBg: '#064e3b',
    surfaceSecondary: '#022c22',
    borderColor: '#34d399',
    text: '#ecfdf5',
    subText: '#a7f3d0',
    pillBg: '#10b981',
    pillText: '#022c22',
    tileBg: 'rgba(6, 78, 59, 0.75)',
    tileBorder: 'rgba(52, 211, 153, 0.38)',
    btnBg: '#34d399',
    btnText: '#022c22',
    photoBg: '#064e3b',
    isDark: true,
  },
  {
    id: 'crimson',
    name: 'Crimson',
    swatch: '#ef4444',
    surfaceBg: '#7f1d1d',
    surfaceSecondary: '#450a0a',
    borderColor: '#f87171',
    text: '#fef2f2',
    subText: '#fecaca',
    pillBg: '#ef4444',
    pillText: '#ffffff',
    tileBg: 'rgba(69, 10, 10, 0.76)',
    tileBorder: 'rgba(248, 113, 113, 0.36)',
    btnBg: '#ef4444',
    btnText: '#ffffff',
    photoBg: '#450a0a',
    isDark: true,
  },
  {
    id: 'platinum',
    name: 'Platinum',
    swatch: '#cbd5e1',
    surfaceBg: '#e2e8f0',
    surfaceSecondary: '#cbd5e1',
    borderColor: '#94a3b8',
    text: '#0f172a',
    subText: '#475569',
    pillBg: '#94a3b8',
    pillText: '#0f172a',
    tileBg: 'rgba(255, 255, 255, 0.84)',
    tileBorder: 'rgba(100, 116, 139, 0.3)',
    btnBg: '#0f172a',
    btnText: '#ffffff',
    photoBg: '#64748b',
    isDark: false,
  },
  {
    id: 'royal',
    name: 'Royal',
    swatch: '#a855f7',
    surfaceBg: '#4c1d95',
    surfaceSecondary: '#2e1065',
    borderColor: '#c084fc',
    text: '#faf5ff',
    subText: '#e9d5ff',
    pillBg: '#a855f7',
    pillText: '#ffffff',
    tileBg: 'rgba(46, 16, 101, 0.76)',
    tileBorder: 'rgba(192, 132, 252, 0.36)',
    btnBg: '#a855f7',
    btnText: '#ffffff',
    photoBg: '#2e1065',
    isDark: true,
  },
  {
    id: 'cyber',
    name: 'Cyber',
    swatch: '#06b6d4',
    surfaceBg: '#164e63',
    surfaceSecondary: '#083344',
    borderColor: '#22d3ee',
    text: '#ecfeff',
    subText: '#a5f3fc',
    pillBg: '#22d3ee',
    pillText: '#041923',
    tileBg: 'rgba(8, 51, 68, 0.76)',
    tileBorder: 'rgba(34, 211, 238, 0.36)',
    btnBg: '#22d3ee',
    btnText: '#041923',
    photoBg: '#083344',
    isDark: true,
  },
  {
    id: 'rose',
    name: 'Rose Gold',
    swatch: '#fb7185',
    surfaceBg: '#9f1239',
    surfaceSecondary: '#6b142d',
    borderColor: '#fda4af',
    text: '#fff1f2',
    subText: '#fecdd3',
    pillBg: '#fda4af',
    pillText: '#1c050a',
    tileBg: 'rgba(76, 5, 25, 0.74)',
    tileBorder: 'rgba(253, 164, 175, 0.36)',
    btnBg: '#fda4af',
    btnText: '#1c050a',
    photoBg: '#6b142d',
    isDark: true,
  },
];

export const CARD_DESIGNS: { id: CardDesignId; name: string; desc: string }[] = [
  { id: 'metallic', name: 'Metallic Foil', desc: 'Diagonal foil sheen & collector rim' },
  { id: 'glass', name: 'Frosted Glass', desc: 'Translucent glass panels & soft blur' },
  { id: 'carbon', name: 'Matte Carbon', desc: 'Dark tactical trim & crisp borders' },
  { id: 'neon', name: 'Holo Neon', desc: 'High-contrast glow & vibrant rim' },
];

export const DEFAULT_CARD_SETTINGS: CardSettings = {
  color: 'gold',
  design: 'metallic',
  motto: 'TRAIN HARD. GROW STRONGER.',
  showPowerRank: true,
  showStreak: true,
  showWorkouts: true,
  showXp: true,
  showPhysicalSpecs: true,
  showSocialCounts: true,
  showMotto: true,
  showPhotoRankBadge: true,
};

export async function loadCardThemesFromServer(): Promise<CardColorTheme[]> {
  try {
    const remote = await apiRequest<CardColorTheme[]>('/app-config/card-themes');
    if (Array.isArray(remote) && remote.length > 0) {
      CARD_COLORS = remote;
    }
  } catch {
    // keep cached/default themes if offline
  }
  return CARD_COLORS;
}

export function getCardColorTheme(colorId?: string): CardColorTheme {
  return CARD_COLORS.find((c) => c.id === colorId) || CARD_COLORS[0];
}

function storageKey(userName?: string | null) {
  const safe = String(userName || 'Guest_User').trim().replace(/\s+/g, '_');
  return `gymsync_${safe}_card_settings`;
}

export async function loadCardSettings(
  userName?: string | null,
  remote?: Partial<CardSettings> | null
): Promise<CardSettings> {
  let local: Partial<CardSettings> = {};
  try {
    const raw = await AsyncStorage.getItem(storageKey(userName));
    if (raw) local = JSON.parse(raw);
  } catch {
    local = {};
  }
  return {
    ...DEFAULT_CARD_SETTINGS,
    ...(remote || {}),
    ...(local || {}),
  };
}

export async function saveCardSettings(
  userName: string | null | undefined,
  settings: CardSettings
): Promise<CardSettings> {
  const merged = { ...DEFAULT_CARD_SETTINGS, ...settings };
  try {
    await AsyncStorage.setItem(storageKey(userName), JSON.stringify(merged));
  } catch {
    // ignore
  }
  return merged;
}
