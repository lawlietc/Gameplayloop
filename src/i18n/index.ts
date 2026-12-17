import type { SupportedLocale } from '../lib/types';
import { normalizeBasePath } from '../lib/constants';
import type { UiDictionary } from './types';
import { zh } from './zh';
import { en } from './en';

export type { UiDictionary } from './types';

export const DICTIONARIES: Record<SupportedLocale, UiDictionary> = {
  zh,
  en,
};

export function getDictionary(locale: SupportedLocale): UiDictionary {
  return DICTIONARIES[locale] ?? zh;
}

export function getOtherLocale(locale: SupportedLocale): SupportedLocale {
  return locale === 'zh' ? 'en' : 'zh';
}

export function withBase(pathFragment: string, base: string = import.meta.env.BASE_URL): string {
  const cleanFragment = pathFragment.replace(/^\/+/, '');
  return `${normalizeBasePath(base)}${cleanFragment}`;
}

export {
  translateGenre,
  translatePlatform,
  translateMonetization,
  translateTag,
  getAllTermLabels,
} from './taxonomy';
