import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadGames, loadGameById, filterGames } from '../src/lib/games';
import {
  translateGenre,
  translatePlatform,
  translateMonetization,
  translateTag,
} from '../src/i18n/taxonomy';

const tempDirs: string[] = [];

function createTempRoot(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gameloop-games-'));
  tempDirs.push(dir);
  return dir;
}

function writeJson(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

afterEach(() => {
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('bilingual content loader & filter seam', () => {
  it('loads real repository games in zh and en with resolved loops and markdown notes', () => {
    const repoGamesDir = path.resolve(process.cwd(), 'content', 'games');
    const zhGames = loadGames('zh', repoGamesDir);
    const enGames = loadGames('en', repoGamesDir);

    expect(zhGames.length).toBeGreaterThanOrEqual(2);
    expect(enGames.length).toBe(zhGames.length);

    const vsZh = loadGameById('vampire-survivors', 'zh', repoGamesDir);
    const vsEn = loadGameById('vampire-survivors', 'en', repoGamesDir);

    expect(vsZh).not.toBeNull();
    expect(vsZh?.title).toBe('吸血鬼幸存者');
    expect(vsZh?.isFallback).toBe(false);
    expect(vsZh?.notesFallback).toBe(false);
    expect(vsZh?.notesHtml).toContain('核心爽点');
    expect(vsZh?.loops.core.nodes[0].label).toContain('走位');
    expect(vsZh?.allTitles).toContain('Vampire Survivors');

    expect(vsEn).not.toBeNull();
    expect(vsEn?.title).toBe('Vampire Survivors');
    expect(vsEn?.isFallback).toBe(false);
    expect(vsEn?.notesHtml).toContain('Core Appeal');
  });

  it('gracefully falls back to defaultLocale when requested locale json or notes are missing', () => {
    const root = createTempRoot();
    const gameDir = path.join(root, 'zh-only-game');

    writeJson(path.join(gameDir, 'data.json'), {
      id: 'zh-only-game',
      defaultLocale: 'zh',
      genres: ['Puzzle'],
      platforms: ['Web'],
      monetization: ['Free'],
      tags: ['zen'],
      verification: 'ai-draft',
      playUrl: null,
      cover: null,
      loops: {
        core: {
          nodes: [
            { id: 'play', type: 'action' },
            { id: 'score', type: 'reward' },
          ],
          edges: [{ id: 'play-score', source: 'play', target: 'score' }],
        },
        meta: null,
      },
      sources: [{ title: 'Notes', url: 'https://example.com' }],
      updatedAt: '2026-12-12',
    });

    writeJson(path.join(gameDir, 'locales', 'zh.json'), {
      title: '仅中文示例',
      summary: '测试缺失英文时的优雅降级。',
      loops: {
        core: {
          title: '核心循环',
          nodes: {
            play: { label: '操作' },
            score: { label: '得分' },
          },
          edges: {
            'play-score': '计分',
          },
        },
      },
    });
    fs.writeFileSync(path.join(gameDir, 'notes.zh.md'), '## 核心爽点\n- 极简流畅', 'utf8');

    const loadedEn = loadGameById('zh-only-game', 'en', root);
    expect(loadedEn).not.toBeNull();
    expect(loadedEn?.isFallback).toBe(true);
    expect(loadedEn?.resolvedLocale).toBe('zh');
    expect(loadedEn?.title).toBe('仅中文示例');
    expect(loadedEn?.notesFallback).toBe(true);
    expect(loadedEn?.notesHtml).toContain('极简流畅');
    expect(loadedEn?.loops.meta).toBeNull();
    expect(loadedEn?.loops.core.edges[0].type).toBe('flow');
  });

  it('filters games by genre, platform, monetization, and cross-locale keyword search', () => {
    const repoGamesDir = path.resolve(process.cwd(), 'content', 'games');
    const zhGames = loadGames('zh', repoGamesDir);

    // Search English title and English summary while viewing zh catalog
    const byEnTitle = filterGames(zhGames, { search: 'vampire' });
    expect(byEnTitle.map((g) => g.id)).toEqual(['vampire-survivors']);

    const byEnSummary = filterGames(zhGames, { search: 'horde-survival' });
    expect(byEnSummary.map((g) => g.id)).toEqual(['vampire-survivors']);

    // Search Chinese title and summary while viewing en catalog
    const enGames = loadGames('en', repoGamesDir);
    const byZhTitle = filterGames(enGames, { search: '宝可梦' });
    expect(byZhTitle.map((g) => g.id)).toEqual(['pokemon-yellow']);

    const byZhSummary = filterGames(enGames, { search: '皮卡丘' });
    expect(byZhSummary.map((g) => g.id)).toEqual(['pokemon-yellow']);

    // Filter by genre + platform + monetization
    const filtered = filterGames(zhGames, {
      genre: 'RPG',
      platform: 'Handheld',
      monetization: 'Buy-to-Play',
    });
    expect(filtered.map((g) => g.id)).toEqual(['pokemon-yellow']);

    // Search by tag
    const byTag = filterGames(zhGames, { search: 'link-cable' });
    expect(byTag.map((g) => g.id)).toEqual(['pokemon-yellow']);

    // Non-matching combination
    const empty = filterGames(zhGames, { genre: 'RPG', monetization: 'IAA' });
    expect(empty).toEqual([]);
  });

  it('localizes genres, platforms, monetization, and tags while keeping industry-standard English terms', () => {
    // Keep industry-standard acronyms/terms in English on zh
    expect(translateGenre('Roguelike', 'zh')).toBe('Roguelike');
    expect(translateGenre('RPG', 'zh')).toBe('RPG');
    expect(translatePlatform('PC', 'zh')).toBe('PC');
    expect(translateMonetization('DLC', 'zh')).toBe('DLC');

    // Translate descriptive taxonomy terms on zh
    expect(translateGenre('Action', 'zh')).toBe('动作');
    expect(translateGenre('Bullet Heaven', 'zh')).toBe('类幸存者');
    expect(translateGenre('Turn-Based', 'zh')).toBe('回合制');
    expect(translateGenre('Monster Taming', 'zh')).toBe('怪物养成');
    expect(translatePlatform('Handheld', 'zh')).toBe('掌机');
    expect(translatePlatform('Mobile', 'zh')).toBe('移动端');
    expect(translateMonetization('Buy-to-Play', 'zh')).toBe('买断制');
    expect(translateMonetization('IAA', 'zh')).toBe('广告变现');

    // Keep English labels on en, graceful fallback for unknown terms
    expect(translateGenre('Bullet Heaven', 'en')).toBe('Bullet Heaven');
    expect(translateGenre('Unknown Genre', 'zh')).toBe('Unknown Genre');
    expect(translateTag('auto-shooter', 'zh')).toBe('自动射击');
    expect(translateTag('custom-tag', 'zh', { 'custom-tag': '自定义标签' })).toBe('自定义标签');
    expect(translateTag('auto-shooter', 'en')).toBe('auto-shooter');

    // Real games resolve tag labels and support searching by localized Chinese taxonomy/tags
    const repoGamesDir = path.resolve(process.cwd(), 'content', 'games');
    const zhGames = loadGames('zh', repoGamesDir);
    const vsZh = loadGameById('vampire-survivors', 'zh', repoGamesDir);
    const pkZh = loadGameById('pokemon-yellow', 'zh', repoGamesDir);

    expect(vsZh?.tagLabels['auto-shooter']).toBe('自动射击');
    expect(pkZh?.tagLabels['pikachu-friendship']).toBe('皮卡丘亲密度');

    expect(filterGames(zhGames, { search: '类幸存者' }).map((g) => g.id)).toEqual([
      'vampire-survivors',
    ]);
    expect(filterGames(zhGames, { search: '掌机' }).map((g) => g.id)).toEqual(['pokemon-yellow']);
    expect(filterGames(zhGames, { search: '广告变现' }).map((g) => g.id)).toEqual([
      'vampire-survivors',
    ]);
    expect(filterGames(zhGames, { search: '自动射击' }).map((g) => g.id)).toEqual([
      'vampire-survivors',
    ]);
    expect(filterGames(zhGames, { search: '皮卡丘亲密度' }).map((g) => g.id)).toEqual([
      'pokemon-yellow',
    ]);
  });
});
