import { StatusBar, Style } from '@capacitor/status-bar';

export type ThemeId = 'discord-grey' | 'amoled-black' | 'light-mode' | 'gta-vi';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  statusBarColor: string;
  statusBarStyle: Style;
  preview: {
    bg: string;
    nav: string;
    msg: string;
    accent: string;
    text: string;
  };
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'discord-grey',
    name: 'Discord Grey',
    description: 'Classic dark charcoal & graphite panels',
    statusBarColor: '#202225',
    statusBarStyle: Style.Dark,
    preview: {
      bg: '#36393f',
      nav: '#2f3136',
      msg: '#40444b',
      accent: '#5865f2',
      text: '#f2f3f5',
    },
  },
  {
    id: 'amoled-black',
    name: 'AMOLED Black',
    description: 'Near-pure black optimised for OLED displays',
    statusBarColor: '#000000',
    statusBarStyle: Style.Dark,
    preview: {
      bg: '#000000',
      nav: '#09090b',
      msg: '#141418',
      accent: '#5865f2',
      text: '#f4f4f5',
    },
  },
  {
    id: 'light-mode',
    name: 'Light Mode',
    description: 'Clean white & light-grey with crisp contrast',
    statusBarColor: '#f2f3f5',
    statusBarStyle: Style.Light,
    preview: {
      bg: '#ffffff',
      nav: '#f2f3f5',
      msg: '#ebedef',
      accent: '#5865f2',
      text: '#1e2124',
    },
  },
  {
    id: 'gta-vi',
    name: 'GTA VI',
    description: 'Cinematic Vice sunset purple, magenta & warm gold',
    statusBarColor: '#1b124a',
    statusBarStyle: Style.Dark,
    preview: {
      bg: 'linear-gradient(145deg, #211c70 0%, #4a006e 48%, #74105d 78%, #6a3411 100%)',
      nav: 'rgba(27, 19, 92, 0.72)',
      msg: 'rgba(78, 45, 0, 0.75)',
      accent: '#ff5ea8',
      text: '#f7f3ff',
    },
  },
];

const THEME_STORAGE_KEY = 'slixer_theme_v1';
const accountThemeKey = (userId: string) => `${THEME_STORAGE_KEY}:user:${encodeURIComponent(userId)}`;

export function getSavedTheme(userId?: string): ThemeId {
  try {
    if (!userId) return 'discord-grey';
    const key = accountThemeKey(userId);
    let stored = localStorage.getItem(key);
    // Migrate the old device-wide theme to the first account that uses it.
    const legacy = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === null && legacy !== null) {
      stored = legacy;
      localStorage.setItem(key, legacy);
      localStorage.removeItem(THEME_STORAGE_KEY);
    }
    const saved = stored as ThemeId | null;
    if (saved && THEMES.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'discord-grey';
}

export function applyTheme(themeId: ThemeId, userId?: string): void {
  document.documentElement.setAttribute('data-theme', themeId);
  try {
    if (userId) localStorage.setItem(accountThemeKey(userId), themeId);
  } catch {
    // Ignore storage errors
  }

  const def = THEMES.find((t) => t.id === themeId);
  if (def) {
    StatusBar.setStyle({ style: def.statusBarStyle }).catch(() => {});
    StatusBar.setBackgroundColor({ color: def.statusBarColor }).catch(() => {});
  }
}
