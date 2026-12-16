import { SUPPORTED_LOCALES, type SupportedLocale } from '../lib/types';

export type TaxonomyKind = 'genres' | 'platforms' | 'monetization' | 'tags';

interface TaxonomyDictionary {
  genres: Record<string, string>;
  platforms: Record<string, string>;
  monetization: Record<string, string>;
  tags: Record<string, string>;
}

const TAXONOMY_DICTS: Record<SupportedLocale, TaxonomyDictionary> = {
  zh: {
    // Keep widely accepted industry-standard English genre terms (Roguelike, RPG, SLG, FPS, etc.)
    // and localize descriptive genres into concise Chinese game-design terms.
    genres: {
      Roguelike: 'Roguelike',
      Roguelite: 'Roguelite',
      RPG: 'RPG',
      ARPG: 'ARPG',
      JRPG: 'JRPG',
      CRPG: 'CRPG',
      SRPG: 'SRPG',
      SLG: 'SLG',
      '4X': '4X',
      FPS: 'FPS',
      TPS: 'TPS',
      MOBA: 'MOBA',
      MMO: 'MMO',
      MMORPG: 'MMORPG',
      RTS: 'RTS',
      TCG: 'TCG',
      CCG: 'CCG',
      Action: '动作',
      Adventure: '冒险',
      'Bullet Heaven': '类幸存者',
      Casual: '休闲',
      'Hybrid-Casual': '混合休闲',
      'Hyper-Casual': '超休闲',
      'Turn-Based': '回合制',
      'Monster Taming': '怪物养成',
      Strategy: '策略',
      Simulation: '模拟经营',
      Puzzle: '益智解谜',
      Deckbuilder: '卡组构筑',
      Extraction: '搜打撤',
      Survival: '生存',
      Sandbox: '沙盒',
      Platformer: '平台跳跃',
      Shooter: '射击',
      Gacha: '抽卡养成',
      Idle: '放置挂机',
      Card: '卡牌',
      Social: '社交',
      Fighting: '格斗',
      Racing: '竞速',
      Rhythm: '音游',
      'Tower Defense': '塔防',
      'Battle Royale': '大逃杀',
      Soulslike: '魂系',
      Metroidvania: '银河城',
    },
    platforms: {
      PC: 'PC',
      VR: 'VR',
      Web: '网页端',
      Console: '主机',
      Mobile: '移动端',
      Handheld: '掌机',
    },
    monetization: {
      'Buy-to-Play': '买断制',
      F2P: '免费游玩',
      IAP: '内购',
      IAA: '广告变现',
      DLC: 'DLC',
      Subscription: '订阅制',
      Free: '完全免费',
    },
    tags: {
      'auto-shooter': '自动射击',
      'horde-survival': '怪潮生存',
      'weapon-evolution': '武器进化',
      'build-crafting': '构筑组合',
      arcana: '秘法卡牌',
      'creature-collector': '精灵收集',
      'type-matchup': '属性克制',
      'gym-progression': '道馆推进',
      'pikachu-friendship': '皮卡丘亲密度',
      'link-cable-trade': '联机交换',
      'deck-building': '卡组构筑',
      'extraction-risk': '撤离博弈',
      'gacha-pity': '抽卡保底',
      'daily-quests': '每日任务',
      'season-pass': '赛季通行证',
      'async-pvp': '异步对抗',
      'co-op': '合作联机',
      'idle-income': '挂机收益',
      'meta-upgrades': '局外强化',
      'prestige-reset': '转生重置',
    },
  },
  en: {
    genres: {},
    platforms: {},
    monetization: {},
    tags: {},
  },
};

export function translateTerm(
  kind: TaxonomyKind,
  key: string,
  locale: SupportedLocale,
  overrides?: Record<string, string>,
): string {
  if (overrides && overrides[key]) {
    return overrides[key];
  }
  return TAXONOMY_DICTS[locale]?.[kind]?.[key] ?? key;
}

export function translateGenre(genre: string, locale: SupportedLocale): string {
  return translateTerm('genres', genre, locale);
}

export function translatePlatform(platform: string, locale: SupportedLocale): string {
  return translateTerm('platforms', platform, locale);
}

export function translateMonetization(model: string, locale: SupportedLocale): string {
  return translateTerm('monetization', model, locale);
}

export function translateTag(
  tag: string,
  locale: SupportedLocale,
  overrides?: Record<string, string>,
): string {
  return translateTerm('tags', tag, locale, overrides);
}

export function getAllTermLabels(kind: TaxonomyKind, key: string): string[] {
  const labels = new Set<string>([key]);
  for (const loc of SUPPORTED_LOCALES) {
    const localized = TAXONOMY_DICTS[loc]?.[kind]?.[key];
    if (localized) {
      labels.add(localized);
    }
  }
  return [...labels];
}
