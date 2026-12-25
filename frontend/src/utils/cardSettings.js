import { fetchCardThemes } from '../services/appConfigService';

export let CARD_COLORS = [
  {
    id: 'gold',
    name: 'Championship Gold',
    swatch: '#eab308',
    accent: '#f59e0b',
    accentDark: '#b45309',
    text: '#1c1917',
    subText: '#44403c',
    surfaceGradient: 'linear-gradient(150deg, #fef08a 0%, #eab308 32%, #ca8a04 68%, #fef3c7 100%)',
    borderColor: '#fde047',
    pillBg: 'linear-gradient(90deg, #fde047 0%, #f59e0b 100%)',
    pillText: '#1c1917',
    tileBg: 'rgba(255, 251, 235, 0.56)',
    tileBorder: 'rgba(180, 83, 9, 0.25)',
    btnBg: 'linear-gradient(135deg, #fde047 0%, #f59e0b 100%)',
    btnText: '#1c1917',
    photoFrameBg: 'linear-gradient(145deg, #ca8a04 0%, #78350f 100%)',
    isDark: false,
  },
  {
    id: 'obsidian',
    name: 'Obsidian Slate',
    swatch: '#3b82f6',
    accent: '#60a5fa',
    accentDark: '#1d4ed8',
    text: '#f8fafc',
    subText: '#cbd5e1',
    surfaceGradient: 'linear-gradient(155deg, #1e293b 0%, #0f172a 52%, #020617 100%)',
    borderColor: '#3b82f6',
    pillBg: 'linear-gradient(90deg, #2563eb 0%, #1d4ed8 100%)',
    pillText: '#ffffff',
    tileBg: 'rgba(15, 23, 42, 0.68)',
    tileBorder: 'rgba(59, 130, 246, 0.32)',
    btnBg: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
    btnText: '#ffffff',
    photoFrameBg: 'linear-gradient(145deg, #1e293b 0%, #020617 100%)',
    isDark: true,
  },
  {
    id: 'emerald',
    name: 'Emerald Titan',
    swatch: '#10b981',
    accent: '#34d399',
    accentDark: '#047857',
    text: '#ecfdf5',
    subText: '#a7f3d0',
    surfaceGradient: 'linear-gradient(150deg, #065f46 0%, #064e3b 50%, #022c22 100%)',
    borderColor: '#34d399',
    pillBg: 'linear-gradient(90deg, #10b981 0%, #059669 100%)',
    pillText: '#022c22',
    tileBg: 'rgba(2, 44, 34, 0.66)',
    tileBorder: 'rgba(52, 211, 153, 0.34)',
    btnBg: 'linear-gradient(135deg, #34d399 0%, #10b981 100%)',
    btnText: '#022c22',
    photoFrameBg: 'linear-gradient(145deg, #065f46 0%, #022c22 100%)',
    isDark: true,
  },
  {
    id: 'crimson',
    name: 'Crimson Fury',
    swatch: '#ef4444',
    accent: '#f87171',
    accentDark: '#991b1b',
    text: '#fef2f2',
    subText: '#fecaca',
    surfaceGradient: 'linear-gradient(150deg, #7f1d1d 0%, #450a0a 55%, #1c0505 100%)',
    borderColor: '#f87171',
    pillBg: 'linear-gradient(90deg, #ef4444 0%, #dc2626 100%)',
    pillText: '#ffffff',
    tileBg: 'rgba(69, 10, 10, 0.68)',
    tileBorder: 'rgba(248, 113, 113, 0.34)',
    btnBg: 'linear-gradient(135deg, #f87171 0%, #dc2626 100%)',
    btnText: '#ffffff',
    photoFrameBg: 'linear-gradient(145deg, #7f1d1d 0%, #1c0505 100%)',
    isDark: true,
  },
  {
    id: 'platinum',
    name: 'Platinum Ice',
    swatch: '#cbd5e1',
    accent: '#64748b',
    accentDark: '#334155',
    text: '#0f172a',
    subText: '#475569',
    surfaceGradient: 'linear-gradient(150deg, #ffffff 0%, #e2e8f0 45%, #cbd5e1 100%)',
    borderColor: '#94a3b8',
    pillBg: 'linear-gradient(90deg, #e2e8f0 0%, #94a3b8 100%)',
    pillText: '#0f172a',
    tileBg: 'rgba(255, 255, 255, 0.78)',
    tileBorder: 'rgba(100, 116, 139, 0.28)',
    btnBg: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
    btnText: '#ffffff',
    photoFrameBg: 'linear-gradient(145deg, #cbd5e1 0%, #64748b 100%)',
    isDark: false,
  },
  {
    id: 'royal',
    name: 'Royal Amethyst',
    swatch: '#a855f7',
    accent: '#c084fc',
    accentDark: '#6b21a8',
    text: '#faf5ff',
    subText: '#e9d5ff',
    surfaceGradient: 'linear-gradient(150deg, #4c1d95 0%, #2e1065 55%, #170536 100%)',
    borderColor: '#c084fc',
    pillBg: 'linear-gradient(90deg, #a855f7 0%, #7e22ce 100%)',
    pillText: '#ffffff',
    tileBg: 'rgba(46, 16, 101, 0.68)',
    tileBorder: 'rgba(192, 132, 252, 0.34)',
    btnBg: 'linear-gradient(135deg, #c084fc 0%, #9333ea 100%)',
    btnText: '#ffffff',
    photoFrameBg: 'linear-gradient(145deg, #4c1d95 0%, #170536 100%)',
    isDark: true,
  },
  {
    id: 'cyber',
    name: 'Cyber Cyan',
    swatch: '#06b6d4',
    accent: '#22d3ee',
    accentDark: '#0e7490',
    text: '#ecfeff',
    subText: '#a5f3fc',
    surfaceGradient: 'linear-gradient(150deg, #164e63 0%, #083344 55%, #041923 100%)',
    borderColor: '#22d3ee',
    pillBg: 'linear-gradient(90deg, #22d3ee 0%, #0891b2 100%)',
    pillText: '#041923',
    tileBg: 'rgba(8, 51, 68, 0.68)',
    tileBorder: 'rgba(34, 211, 238, 0.34)',
    btnBg: 'linear-gradient(135deg, #22d3ee 0%, #06b6d4 100%)',
    btnText: '#041923',
    photoFrameBg: 'linear-gradient(145deg, #164e63 0%, #041923 100%)',
    isDark: true,
  },
  {
    id: 'rose',
    name: 'Rose Gold',
    swatch: '#fb7185',
    accent: '#fda4af',
    accentDark: '#be123c',
    text: '#fff1f2',
    subText: '#fecdd3',
    surfaceGradient: 'linear-gradient(150deg, #9f1239 0%, #6b142d 48%, #3b0716 100%)',
    borderColor: '#fda4af',
    pillBg: 'linear-gradient(90deg, #fda4af 0%, #f43f5e 100%)',
    pillText: '#1c050a',
    tileBg: 'rgba(76, 5, 25, 0.64)',
    tileBorder: 'rgba(253, 164, 175, 0.34)',
    btnBg: 'linear-gradient(135deg, #fda4af 0%, #f43f5e 100%)',
    btnText: '#1c050a',
    photoFrameBg: 'linear-gradient(145deg, #9f1239 0%, #3b0716 100%)',
    isDark: true,
  },
];

export const CARD_DESIGNS = [
  { id: 'metallic', name: 'Metallic Foil', desc: 'Diagonal foil sheen & collector frame' },
  { id: 'glass', name: 'Frosted Glass', desc: 'Translucent glass panels & soft blur' },
  { id: 'carbon', name: 'Matte Carbon', desc: 'Tactical carbon texture & crisp edge' },
  { id: 'neon', name: 'Holo Neon', desc: 'Iridescent glow & high-contrast rim' },
];

export const DEFAULT_CARD_SETTINGS = {
  color: 'gold',
  customPrimary: '#1e293b',
  customSecondary: '#0f172a',
  customAccent: '#38bdf8',
  customText: '#f8fafc',
  gradientAngle: 150,
  design: 'metallic',
  cardRadius: '18px',
  fontStyle: 'default',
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

export async function loadCardThemesFromServer() {
  try {
    const themes = await fetchCardThemes();
    if (Array.isArray(themes) && themes.length > 0) {
      CARD_COLORS = themes;
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('gymsync-card-themes-updated', { detail: themes }));
      }
    }
    return CARD_COLORS;
  } catch {
    return CARD_COLORS;
  }
}

if (typeof window !== 'undefined') {
  loadCardThemesFromServer().catch(() => {});
}

const isHexDark = (hex = '#0f172a') => {
  const clean = String(hex).replace('#', '');
  if (clean.length !== 6) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 140;
};

export function getCardColorTheme(colorId, settings = {}) {
  if (colorId === 'custom') {
    const p = settings?.customPrimary || '#1e293b';
    const s = settings?.customSecondary || '#0f172a';
    const a = settings?.customAccent || '#38bdf8';
    const t = settings?.customText || '#f8fafc';
    const angle = Number(settings?.gradientAngle) || 150;
    const dark = isHexDark(p);
    return {
      id: 'custom',
      name: 'Custom Theme',
      swatch: p,
      accent: a,
      accentDark: s,
      text: t,
      subText: dark ? 'rgba(248, 250, 252, 0.78)' : 'rgba(15, 23, 42, 0.75)',
      surfaceGradient: `linear-gradient(${angle}deg, ${p} 0%, ${s} 100%)`,
      borderColor: a,
      pillBg: `linear-gradient(90deg, ${a} 0%, ${p} 100%)`,
      pillText: isHexDark(a) ? '#ffffff' : '#0f172a',
      tileBg: dark ? 'rgba(15, 23, 42, 0.56)' : 'rgba(255, 255, 255, 0.65)',
      tileBorder: `${a}55`,
      btnBg: `linear-gradient(135deg, ${a} 0%, ${s} 100%)`,
      btnText: isHexDark(a) ? '#ffffff' : '#0f172a',
      photoFrameBg: `linear-gradient(${angle}deg, ${p} 0%, ${s} 100%)`,
      isDark: dark,
    };
  }
  return CARD_COLORS.find((c) => c.id === colorId) || CARD_COLORS[0];
}

export function getCardStorageKey(userName) {
  const safe = String(userName || 'Guest_User').trim().replace(/\s+/g, '_');
  return `gymsync_${safe}_card_settings`;
}

export function getStoredCardSettings(userName, remoteSettings) {
  let local = {};
  try {
    const raw = localStorage.getItem(getCardStorageKey(userName));
    if (raw) local = JSON.parse(raw);
  } catch {
    local = {};
  }
  return {
    ...DEFAULT_CARD_SETTINGS,
    ...(remoteSettings && typeof remoteSettings === 'object' ? remoteSettings : {}),
    ...(local && typeof local === 'object' ? local : {}),
  };
}

export function saveStoredCardSettings(userName, settings) {
  const merged = { ...DEFAULT_CARD_SETTINGS, ...settings };
  try {
    localStorage.setItem(getCardStorageKey(userName), JSON.stringify(merged));
    window.dispatchEvent(new CustomEvent('gymsync-card-settings-updated', { detail: { userName, settings: merged } }));
  } catch {
    // ignore storage quota errors
  }
  return merged;
}
