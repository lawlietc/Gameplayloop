import type { SupportedLocale } from './types';

export const THEME_STORAGE_KEY = 'gameloop-theme';
export const LOCALE_STORAGE_KEY = 'gameloop-locale';
export const CARD_STYLE_STORAGE_KEY = 'gameloop-card-style';

export type ThemePreference = 'auto' | 'dark' | 'light';
export type ResolvedTheme = 'dark' | 'light';
export type LocalePreference = 'auto' | SupportedLocale;
export type CardStyle = 'classic' | 'foil';

export function parseThemePreference(raw: string | null | undefined): ThemePreference {
  if (raw === 'dark' || raw === 'light' || raw === 'auto') {
    return raw;
  }
  return 'auto';
}

export function resolveTheme(
  preference: ThemePreference,
  prefersLight: boolean,
): ResolvedTheme {
  if (preference === 'dark' || preference === 'light') {
    return preference;
  }
  return prefersLight ? 'light' : 'dark';
}

export function parseCardStylePreference(raw: string | null | undefined): CardStyle {
  return raw === 'classic' ? 'classic' : 'foil';
}

export function parseLocalePreference(raw: string | null | undefined): LocalePreference {
  if (raw === 'en' || raw === 'zh' || raw === 'auto') {
    return raw;
  }
  return 'auto';
}

export function detectBrowserLocale(
  languages: ReadonlyArray<string> | undefined,
  fallback: SupportedLocale = 'en',
): SupportedLocale {
  if (!languages || languages.length === 0) {
    return fallback;
  }
  for (const tag of languages) {
    const normalized = tag.trim().toLowerCase();
    if (!normalized) continue;
    if (normalized === 'zh' || normalized.startsWith('zh-')) return 'zh';
    if (normalized === 'en' || normalized.startsWith('en-')) return 'en';
  }
  return fallback;
}

export function resolveLocale(
  preference: LocalePreference,
  browserLanguages: ReadonlyArray<string> | undefined,
  fallback: SupportedLocale = 'en',
): SupportedLocale {
  if (preference === 'zh' || preference === 'en') {
    return preference;
  }
  return detectBrowserLocale(browserLanguages, fallback);
}

export function resolveDisplayedLocalePref(
  savedPreference: LocalePreference,
  currentLocale: SupportedLocale,
): LocalePreference {
  return savedPreference === 'auto' ? 'auto' : currentLocale;
}
