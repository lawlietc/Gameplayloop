import { describe, it, expect } from 'vitest';
import {
  CARD_STYLE_STORAGE_KEY,
  LOCALE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  detectBrowserLocale,
  parseCardStylePreference,
  parseLocalePreference,
  parseThemePreference,
  resolveDisplayedLocalePref,
  resolveLocale,
  resolveTheme,
} from '../src/lib/preferences';

describe('theme & locale preference resolution seam', () => {
  it('exposes stable localStorage keys', () => {
    expect(THEME_STORAGE_KEY).toBe('gameloop-theme');
    expect(LOCALE_STORAGE_KEY).toBe('gameloop-locale');
  });

  it('defaults theme preference to auto and accepts valid explicit choices', () => {
    expect(parseThemePreference(null)).toBe('auto');
    expect(parseThemePreference(undefined)).toBe('auto');
    expect(parseThemePreference('')).toBe('auto');
    expect(parseThemePreference('sepia')).toBe('auto');
    expect(parseThemePreference('auto')).toBe('auto');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('light')).toBe('light');
  });

  it('resolves effective theme from preference and browser color scheme', () => {
    expect(resolveTheme('auto', true)).toBe('light');
    expect(resolveTheme('auto', false)).toBe('dark');
    expect(resolveTheme('dark', true)).toBe('dark');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('light', false)).toBe('light');
  });

  it('defaults locale preference to auto and accepts valid explicit choices', () => {
    expect(parseLocalePreference(null)).toBe('auto');
    expect(parseLocalePreference(undefined)).toBe('auto');
    expect(parseLocalePreference('')).toBe('auto');
    expect(parseLocalePreference('ja')).toBe('auto');
    expect(parseLocalePreference('auto')).toBe('auto');
    expect(parseLocalePreference('en')).toBe('en');
    expect(parseLocalePreference('zh')).toBe('zh');
  });

  it('detects browser locale in priority order with fallback', () => {
    expect(detectBrowserLocale(['zh-CN', 'en-US'])).toBe('zh');
    expect(detectBrowserLocale(['zh-TW'])).toBe('zh');
    expect(detectBrowserLocale(['zh-Hans-CN'])).toBe('zh');
    expect(detectBrowserLocale(['ZH'])).toBe('zh');
    expect(detectBrowserLocale(['en-US', 'zh-CN'])).toBe('en');
    expect(detectBrowserLocale(['en-GB'])).toBe('en');
    expect(detectBrowserLocale(['ja-JP', 'zh-HK'])).toBe('zh');
    expect(detectBrowserLocale(['ja-JP', 'en'])).toBe('en');
    expect(detectBrowserLocale(['fr-FR', 'de-DE'])).toBe('en');
    expect(detectBrowserLocale(['fr-FR'], 'zh')).toBe('zh');
    expect(detectBrowserLocale([])).toBe('en');
    expect(detectBrowserLocale(undefined)).toBe('en');
  });

  it('resolves effective locale from preference and browser languages', () => {
    expect(resolveLocale('auto', ['zh-CN'])).toBe('zh');
    expect(resolveLocale('auto', ['en-US'])).toBe('en');
    expect(resolveLocale('en', ['zh-CN'])).toBe('en');
    expect(resolveLocale('zh', ['en-US'])).toBe('zh');
  });

  it('shows auto when saved preference is auto, otherwise reflects the active page locale', () => {
    expect(resolveDisplayedLocalePref('auto', 'zh')).toBe('auto');
    expect(resolveDisplayedLocalePref('auto', 'en')).toBe('auto');
    expect(resolveDisplayedLocalePref('zh', 'zh')).toBe('zh');
    expect(resolveDisplayedLocalePref('en', 'en')).toBe('en');
    // Direct navigation to /zh/ while saved preference was en should match rendered page locale
    expect(resolveDisplayedLocalePref('en', 'zh')).toBe('zh');
    expect(resolveDisplayedLocalePref('zh', 'en')).toBe('en');
  });

  it('defaults card style to gold foil and preserves explicit classic choice', () => {
    expect(CARD_STYLE_STORAGE_KEY).toBe('gameloop-card-style');
    expect(parseCardStylePreference(null)).toBe('foil');
    expect(parseCardStylePreference(undefined)).toBe('foil');
    expect(parseCardStylePreference('')).toBe('foil');
    expect(parseCardStylePreference('unknown')).toBe('foil');
    expect(parseCardStylePreference('foil')).toBe('foil');
    expect(parseCardStylePreference('classic')).toBe('classic');
  });
});
