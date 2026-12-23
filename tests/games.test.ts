import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  loadGames,
  loadGameById,
  filterGames,
  collectCatalogFacets,
  parseCatalogQueryFromSearch,
} from '../src/lib/games';
import {
  translateGenre,
  translatePlatform,
  translateMonetization,
  translateTag,
} from '../src/i18n/taxonomy';
import { isGitHubUrl } from '../src/lib/constants';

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
      authorship: 'ai',
      verification: 'unverified',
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

  it('filters games by genre, platform, year, and cross-locale keyword search', () => {
    const repoGamesDir = path.resolve(process.cwd(), 'content', 'games');
    const zhGames = loadGames('zh', repoGamesDir);

    // Collect catalog facets including descending unique release years
    const facets = collectCatalogFacets(zhGames);
    expect(facets.years).toEqual([2025, 2022, 2018, 1998]);
    expect('monetization' in facets).toBe(false);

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

    // Filter by genre + platform + release year
    const filtered = filterGames(zhGames, {
      genre: 'RPG',
      platform: 'Handheld',
      year: '1998',
    });
    expect(filtered.map((g) => g.id)).toEqual(['pokemon-yellow']);

    // Search by release year keyword
    const byYearSearch = filterGames(zhGames, { search: '2018' });
    expect(byYearSearch.map((g) => g.id)).toEqual(['monster-hunter-world']);

    // Search by tag
    const byTag = filterGames(zhGames, { search: 'link-cable' });
    expect(byTag.map((g) => g.id)).toEqual(['pokemon-yellow']);

    // Non-matching combination
    const empty = filterGames(zhGames, { genre: 'RPG', year: '2022' });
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

  it('loads optional signature loop with resolved zoomFromLabel, focusSummary, releaseYear, and curationTrack', () => {
    const root = createTempRoot();
    const gameDir = path.join(root, 'signature-demo');

    writeJson(path.join(gameDir, 'data.json'), {
      id: 'signature-demo',
      defaultLocale: 'en',
      releaseYear: 2019,
      curationTrack: 'modern',
      genres: ['Action'],
      platforms: ['PC'],
      monetization: ['Buy-to-Play'],
      tags: ['parry'],
      authorship: 'human-ai',
      verification: 'verified',
      verifiedBy: [
        {
          name: 'lawlietc',
          url: 'https://github.com/lawlietc',
          date: '2026-12-17',
          note: 'Playtested parry timing and posture breaks.',
        },
      ],
      playUrl: null,
      cover: null,
      loops: {
        core: {
          nodes: [
            { id: 'explore', type: 'action' },
            { id: 'combat', type: 'challenge' },
          ],
          edges: [
            { id: 'e1', source: 'explore', target: 'combat' },
            { id: 'e2', source: 'combat', target: 'explore', type: 'feedback' },
          ],
        },
        signature: {
          zoomFrom: 'combat',
          nodes: [
            { id: 'read', type: 'decision' },
            { id: 'deflect', type: 'action' },
            { id: 'deathblow', type: 'reward' },
          ],
          edges: [
            { id: 's1', source: 'read', target: 'deflect' },
            { id: 's2', source: 'deflect', target: 'deathblow', type: 'feedback' },
            { id: 's3', source: 'deathblow', target: 'read' },
          ],
        },
        meta: null,
      },
      sources: [{ title: 'Playtest', url: 'https://example.com', type: 'playtest' }],
      updatedAt: '2026-12-17',
    });

    writeJson(path.join(gameDir, 'locales', 'en.json'), {
      title: 'Signature Demo',
      summary: 'A demo verifying signature loop loading.',
      loops: {
        core: {
          title: 'Core Loop',
          nodes: {
            explore: { label: 'Explore Map' },
            combat: { label: 'Duel Enemies' },
          },
          edges: {
            e1: 'Engage',
            e2: 'Advance',
          },
        },
        signature: {
          title: 'Signature Loop · Deflect & Posture',
          focusSummary: 'Defense turns directly into offense through rhythmic posture damage.',
          nodes: {
            read: { label: 'Read Tells' },
            deflect: { label: 'Timed Deflect' },
            deathblow: { label: 'Posture Deathblow' },
          },
          edges: {
            s1: 'Parry window',
            s2: 'Fill posture bar',
            s3: 'Next phase',
          },
        },
      },
    });

    const loaded = loadGameById('signature-demo', 'en', root);
    expect(loaded).not.toBeNull();
    expect(loaded?.releaseYear).toBe(2019);
    expect(loaded?.curationTrack).toBe('modern');
    expect(loaded?.loops.signature).not.toBeNull();
    expect(loaded?.loops.signature?.zoomFrom).toBe('combat');
    expect(loaded?.loops.signature?.zoomFromLabel).toBe('Duel Enemies');
    expect(loaded?.loops.signature?.focusSummary).toContain('posture damage');
    expect(loaded?.loops.signature?.nodes).toHaveLength(3);
    expect(loaded?.authorship).toBe('human-ai');
    expect(loaded?.verification).toBe('verified');
    expect(loaded?.verifiedBy).toEqual([
      {
        name: 'lawlietc',
        url: 'https://github.com/lawlietc',
        date: '2026-12-17',
        note: 'Playtested parry timing and posture breaks.',
      },
    ]);
  });

  it('normalizes omitted verifiedBy to [] and detects GitHub profile URLs accurately', () => {
    const repoGamesDir = path.resolve(process.cwd(), 'content', 'games');
    const pkEn = loadGameById('pokemon-yellow', 'en', repoGamesDir)!;
    const vsEn = loadGameById('vampire-survivors', 'en', repoGamesDir)!;

    expect(pkEn.authorship).toBe('ai');
    expect(pkEn.verification).toBe('verified');
    expect(pkEn.verifiedBy).toEqual([
      {
        name: 'lawlietc',
        url: 'https://github.com/lawlietc',
        date: '2026-12-17',
      },
    ]);

    expect(vsEn.authorship).toBe('ai');
    expect(vsEn.verification).toBe('unverified');
    expect(vsEn.verifiedBy).toEqual([]);

    expect(isGitHubUrl('https://github.com/lawlietc')).toBe(true);
    expect(isGitHubUrl('https://www.github.com/lawlietc')).toBe(true);
    expect(isGitHubUrl('https://example.com/lawlietc')).toBe(false);
    expect(isGitHubUrl('https://fakegithub.com/lawlietc')).toBe(false);
    expect(isGitHubUrl('not-a-url')).toBe(false);
  });

  it('loads and searches releasePlatforms and parses catalog ?q= URL search queries', () => {
    const repoGamesDir = path.resolve(process.cwd(), 'content', 'games');
    const zhGames = loadGames('zh', repoGamesDir);
    const pkZh = loadGameById('pokemon-yellow', 'zh', repoGamesDir)!;
    const vsZh = loadGameById('vampire-survivors', 'zh', repoGamesDir)!;

    expect(pkZh.releasePlatforms).toContain('Game Boy');
    expect(vsZh.releasePlatforms).toEqual(
      expect.arrayContaining(['PC', 'Nintendo Switch', 'PS5']),
    );

    // Clicking any releasePlatform or localized tag label must match in filterGames
    expect(filterGames(zhGames, { search: 'Game Boy' }).map((g) => g.id)).toContain(
      'pokemon-yellow',
    );
    expect(filterGames(zhGames, { search: 'Nintendo Switch' }).map((g) => g.id)).toContain(
      'vampire-survivors',
    );
    expect(filterGames(zhGames, { search: pkZh.tagLabels['type-matchup'] }).map((g) => g.id)).toContain(
      'pokemon-yellow',
    );

    // URL query parsing for clickable tag navigation into catalog
    expect(parseCatalogQueryFromSearch('?q=%E5%B1%9E%E6%80%A7%E5%85%8B%E5%88%B6')).toEqual({
      search: '属性克制',
      genre: '',
      platform: '',
      year: '',
    });
    expect(parseCatalogQueryFromSearch('?q=Game+Boy&genre=RPG&year=1998')).toEqual({
      search: 'Game Boy',
      genre: 'RPG',
      platform: '',
      year: '1998',
    });
  });
});
