import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validateContent } from '../src/lib/validate-content';
import { SOURCE_TYPES } from '../src/lib/types';
import { en } from '../src/i18n/en';
import { zh } from '../src/i18n/zh';

const tempDirs: string[] = [];

function createTempRoot(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gameloop-validate-'));
  tempDirs.push(dir);
  return dir;
}

function writeJson(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function writeMinimalValidGame(rootDir: string, gameId = 'sample-game') {
  const gameDir = path.join(rootDir, gameId);
  writeJson(path.join(gameDir, 'data.json'), {
    id: gameId,
    defaultLocale: 'zh',
    genres: ['Puzzle'],
    platforms: ['Web'],
    monetization: ['Free'],
    tags: ['minimal'],
    coreDrivers: ['mastery'],
    authorship: 'human',
    verification: 'verified',
    verifiedBy: [
      {
        name: 'lawlietc',
        url: 'https://github.com/lawlietc',
        date: '2026-12-12',
      },
    ],
    playUrl: 'https://example.com/play',
    cover: null,
    loops: {
      core: {
        nodes: [
          { id: 'slide', type: 'action' },
          { id: 'merge', type: 'reward' },
        ],
        edges: [
          { id: 'slide-merge', source: 'slide', target: 'merge', type: 'flow' },
          { id: 'merge-slide', source: 'merge', target: 'slide', type: 'feedback' },
        ],
      },
      meta: null,
    },
    sources: [
      { title: 'Official Playtest', url: 'https://example.com/play', type: 'playtest' },
    ],
    updatedAt: '2026-12-12',
  });

  writeJson(path.join(gameDir, 'locales', 'zh.json'), {
    title: '示例小游戏',
    summary: '无局外循环的极简示例。',
    loops: {
      core: {
        title: '核心循环',
        nodes: {
          slide: { label: '滑动方块', detail: '单向滑动合并相同数字。' },
          merge: { label: '合成高分' },
        },
        edges: {
          'slide-merge': '触发合并',
          'merge-slide': '生成新块',
        },
      },
    },
  });

  return gameDir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('validateContent seam', () => {
  it('passes for a valid minimal game with meta: null', () => {
    const root = createTempRoot();
    writeMinimalValidGame(root);

    const result = validateContent(root);
    expect(result.valid).toBe(true);
    expect(result.gameCount).toBe(1);
    expect(result.issues).toEqual([]);
  });

  it('passes for the real repository games (vampire-survivors and pokemon-yellow)', () => {
    const repoGamesDir = path.resolve(process.cwd(), 'content', 'games');
    const result = validateContent(repoGamesDir);

    expect(result.issues).toEqual([]);
    expect(result.valid).toBe(true);
    expect(result.gameCount).toBeGreaterThanOrEqual(2);
  });

  it('reports schema errors when node.type is invalid or folder id mismatches data.id', () => {
    const root = createTempRoot();
    const gameDir = writeMinimalValidGame(root, 'bad-game');
    const raw = JSON.parse(fs.readFileSync(path.join(gameDir, 'data.json'), 'utf8'));
    raw.id = 'wrong-id';
    raw.loops.core.nodes[0].type = 'not-a-valid-type';
    writeJson(path.join(gameDir, 'data.json'), raw);

    const result = validateContent(root);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === 'ID_MISMATCH')).toBe(true);
    expect(result.issues.some((i) => i.code === 'SCHEMA_ERROR')).toBe(true);
  });

  it('reports cross-file locale mismatches for missing or orphan node/edge IDs', () => {
    const root = createTempRoot();
    const gameDir = writeMinimalValidGame(root, 'locale-drift');
    writeJson(path.join(gameDir, 'locales', 'zh.json'), {
      title: '漂移测试',
      summary: '缺少节点并多出孤儿边。',
      loops: {
        core: {
          title: '核心循环',
          nodes: {
            slide: { label: '滑动方块' },
            ghost: { label: '不存在的节点' },
          },
          edges: {
            'slide-merge': '触发合并',
            'orphan-edge': '多余边',
          },
        },
      },
    });

    const result = validateContent(root);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === 'LOCALE_MISSING_NODE')).toBe(true);
    expect(result.issues.some((i) => i.code === 'LOCALE_ORPHAN_NODE')).toBe(true);
    expect(result.issues.some((i) => i.code === 'LOCALE_MISSING_EDGE')).toBe(true);
    expect(result.issues.some((i) => i.code === 'LOCALE_ORPHAN_EDGE')).toBe(true);
  });

  it('reports dangling edges and isolated nodes in loop topology', () => {
    const root = createTempRoot();
    const gameDir = writeMinimalValidGame(root, 'broken-graph');
    const raw = JSON.parse(fs.readFileSync(path.join(gameDir, 'data.json'), 'utf8'));
    raw.loops.core.nodes.push({ id: 'lonely', type: 'social' });
    raw.loops.core.edges[0].target = 'missing-node';
    writeJson(path.join(gameDir, 'data.json'), raw);

    const loc = JSON.parse(fs.readFileSync(path.join(gameDir, 'locales', 'zh.json'), 'utf8'));
    loc.loops.core.nodes.lonely = { label: '孤立节点' };
    writeJson(path.join(gameDir, 'locales', 'zh.json'), loc);

    const result = validateContent(root);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === 'DANGLING_EDGE')).toBe(true);
    expect(result.issues.some((i) => i.code === 'ISOLATED_NODE')).toBe(true);
  });

  it('reports missing local images and oversized WebP files', () => {
    const root = createTempRoot();
    const gameDir = writeMinimalValidGame(root, 'image-check');
    const raw = JSON.parse(fs.readFileSync(path.join(gameDir, 'data.json'), 'utf8'));
    raw.cover = './images/cover.webp';
    raw.loops.core.nodes[0].image = './images/missing-node.webp';
    writeJson(path.join(gameDir, 'data.json'), raw);

    // Create an oversized (> 300KB) valid-header WebP file
    const imagesDir = path.join(gameDir, 'images');
    fs.mkdirSync(imagesDir, { recursive: true });
    const oversizedWebp = Buffer.alloc(320 * 1024, 0);
    oversizedWebp.write('RIFF', 0, 'ascii');
    oversizedWebp.write('WEBP', 8, 'ascii');
    fs.writeFileSync(path.join(imagesDir, 'cover.webp'), oversizedWebp);

    const result = validateContent(root);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === 'IMAGE_TOO_LARGE')).toBe(true);
    expect(result.issues.some((i) => i.code === 'IMAGE_NOT_FOUND')).toBe(true);
  });

  it('rejects non-WebP image paths and fake WebP headers, disconnected graphs, and orphan meta locales', () => {
    const root = createTempRoot();
    const gameDir = writeMinimalValidGame(root, 'strict-checks');
    const raw = JSON.parse(fs.readFileSync(path.join(gameDir, 'data.json'), 'utf8'));
    raw.cover = './images/cover.webp';
    raw.loops.core.nodes.push(
      { id: 'c1', type: 'social', image: './images/not-webp.png' },
      { id: 'c2', type: 'trigger' },
    );
    raw.loops.core.edges.push({ id: 'c1-c2', source: 'c1', target: 'c2', type: 'flow' });
    writeJson(path.join(gameDir, 'data.json'), raw);

    // Fake non-WebP bytes inside cover.webp
    const imagesDir = path.join(gameDir, 'images');
    fs.mkdirSync(imagesDir, { recursive: true });
    fs.writeFileSync(path.join(imagesDir, 'cover.webp'), Buffer.from('not-a-webp-file'));

    const loc = JSON.parse(fs.readFileSync(path.join(gameDir, 'locales', 'zh.json'), 'utf8'));
    loc.loops.core.nodes.c1 = { label: '孤岛一' };
    loc.loops.core.nodes.c2 = { label: '孤岛二' };
    loc.loops.core.edges['c1-c2'] = '断开连接';
    loc.loops.meta = {
      title: '多余的局外循环',
      nodes: { a: { label: 'A' } },
      edges: {},
    };
    writeJson(path.join(gameDir, 'locales', 'zh.json'), loc);

    const result = validateContent(root);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === 'SCHEMA_ERROR')).toBe(true);
    expect(result.issues.some((i) => i.code === 'INVALID_WEBP')).toBe(true);
    expect(result.issues.some((i) => i.code === 'DISCONNECTED_GRAPH')).toBe(true);
    expect(result.issues.some((i) => i.code === 'LOCALE_ORPHAN_META')).toBe(true);
  });

  it('allows optional localized tags matching data.json and rejects orphan locale tag keys', () => {
    const root = createTempRoot();
    const gameDir = writeMinimalValidGame(root, 'tag-i18n');
    const locPath = path.join(gameDir, 'locales', 'zh.json');
    const loc = JSON.parse(fs.readFileSync(locPath, 'utf8'));

    loc.tags = { minimal: '极简机制' };
    writeJson(locPath, loc);
    expect(validateContent(root).valid).toBe(true);

    loc.tags = { minimal: '极简机制', 'non-existent-tag': '幽灵标签' };
    writeJson(locPath, loc);
    const invalidResult = validateContent(root);
    expect(invalidResult.valid).toBe(false);
    expect(invalidResult.issues.some((i) => i.code === 'LOCALE_ORPHAN_TAG')).toBe(true);
  });

  it('validates optional loops.signature with zoomFrom, focusSummary, releaseYear, and curationTrack', () => {
    const root = createTempRoot();
    const gameDir = writeMinimalValidGame(root, 'three-layer-game');
    const dataPath = path.join(gameDir, 'data.json');
    const locPath = path.join(gameDir, 'locales', 'zh.json');

    const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
    raw.releaseYear = 1998;
    raw.curationTrack = 'classic';
    raw.releasePlatforms = ['Game Boy', 'Nintendo 3DS'];
    raw.loops.signature = {
      zoomFrom: 'slide',
      nodes: [
        { id: 'plan', type: 'decision' },
        { id: 'chain', type: 'action' },
      ],
      edges: [
        { id: 'plan-chain', source: 'plan', target: 'chain', type: 'flow' },
        { id: 'chain-plan', source: 'chain', target: 'plan', type: 'feedback' },
      ],
    };
    writeJson(dataPath, raw);

    const loc = JSON.parse(fs.readFileSync(locPath, 'utf8'));
    loc.loops.signature = {
      title: '标志性循环 · 连消决策',
      focusSummary: '通过预判两步落点触发连环合并，是本作区别于普通滑块的核心张力。',
      nodes: {
        plan: { label: '预判落点', detail: '保持最大数字锁定角落。' },
        chain: { label: '连环合并', detail: '一次滑动触发多级合成。' },
      },
      edges: {
        'plan-chain': '执行滑动',
        'chain-plan': '棋盘刷新',
      },
    };
    writeJson(locPath, loc);

    const validResult = validateContent(root);
    expect(validResult.issues).toEqual([]);
    expect(validResult.valid).toBe(true);
  });

  it('rejects invalid zoomFrom, missing/orphan signature locales, and signature node/edge drift', () => {
    const root = createTempRoot();
    const gameDir = writeMinimalValidGame(root, 'bad-signature');
    const dataPath = path.join(gameDir, 'data.json');
    const locPath = path.join(gameDir, 'locales', 'zh.json');

    // Case 1: orphan signature in locale when data.json has no signature
    const locOrphan = JSON.parse(fs.readFileSync(locPath, 'utf8'));
    locOrphan.loops.signature = {
      title: '多余标志性循环',
      nodes: { x: { label: 'X' } },
      edges: {},
    };
    writeJson(locPath, locOrphan);
    const orphanRes = validateContent(root);
    expect(orphanRes.valid).toBe(false);
    expect(orphanRes.issues.some((i) => i.code === 'LOCALE_ORPHAN_SIGNATURE')).toBe(true);

    // Case 2: data.json defines signature with invalid zoomFrom, while locale omits signature
    const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
    raw.curationTrack = 'invalid-track';
    raw.loops.signature = {
      zoomFrom: 'non-existent-core-node',
      nodes: [
        { id: 's1', type: 'action' },
        { id: 's2', type: 'challenge' },
      ],
      edges: [{ id: 's1-s2', source: 's1', target: 's2', type: 'risk' }],
    };
    writeJson(dataPath, raw);
    delete locOrphan.loops.signature;
    writeJson(locPath, locOrphan);

    const missingRes = validateContent(root);
    expect(missingRes.valid).toBe(false);
    expect(missingRes.issues.some((i) => i.code === 'SCHEMA_ERROR')).toBe(true);
    expect(missingRes.issues.some((i) => i.code === 'INVALID_ZOOM_FROM')).toBe(true);
    expect(missingRes.issues.some((i) => i.code === 'LOCALE_MISSING_SIGNATURE')).toBe(true);

    // Case 3: signature locale node/edge parity mismatch
    raw.curationTrack = 'modern';
    raw.loops.signature.zoomFrom = 'slide';
    writeJson(dataPath, raw);
    locOrphan.loops.signature = {
      title: '漂移标志性循环',
      nodes: {
        s1: { label: '节点1' },
        ghost: { label: '幽灵节点' },
      },
      edges: {
        'ghost-edge': '幽灵边',
      },
    };
    writeJson(locPath, locOrphan);

    const driftRes = validateContent(root);
    expect(driftRes.valid).toBe(false);
    expect(driftRes.issues.some((i) => i.code === 'LOCALE_MISSING_NODE')).toBe(true);
    expect(driftRes.issues.some((i) => i.code === 'LOCALE_ORPHAN_NODE')).toBe(true);
    expect(driftRes.issues.some((i) => i.code === 'LOCALE_MISSING_EDGE')).toBe(true);
    expect(driftRes.issues.some((i) => i.code === 'LOCALE_ORPHAN_EDGE')).toBe(true);
  });

  it('validates decoupled authorship, verification, and verifiedBy attribution integrity', () => {
    const root = createTempRoot();
    const gameDir = writeMinimalValidGame(root, 'provenance-check');
    const dataPath = path.join(gameDir, 'data.json');

    // Valid: AI-drafted & unverified (no verifiedBy)
    const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
    raw.authorship = 'ai';
    raw.verification = 'unverified';
    delete raw.verifiedBy;
    writeJson(dataPath, raw);
    expect(validateContent(root).issues).toEqual([]);

    // Valid: human-ai & verified with multiple verifiers including optional note
    raw.authorship = 'human-ai';
    raw.verification = 'verified';
    raw.verifiedBy = [
      {
        name: 'lawlietc',
        url: 'https://github.com/lawlietc',
        date: '2026-12-17',
        note: 'Playtested core loop and verified node transitions.',
      },
      {
        name: 'Designer B',
        url: 'https://example.org/designer-b',
      },
    ];
    writeJson(dataPath, raw);
    expect(validateContent(root).issues).toEqual([]);

    // Invalid: verified without any verifiedBy entries
    raw.verifiedBy = [];
    writeJson(dataPath, raw);
    const missingVerifierRes = validateContent(root);
    expect(missingVerifierRes.valid).toBe(false);
    expect(missingVerifierRes.issues.some((i) => i.code === 'VERIFIED_MISSING_VERIFIER')).toBe(true);

    // Invalid: unverified with non-empty verifiedBy
    raw.verification = 'unverified';
    raw.verifiedBy = [{ name: 'lawlietc', url: 'https://github.com/lawlietc' }];
    writeJson(dataPath, raw);
    const unverifiedWithVerifierRes = validateContent(root);
    expect(unverifiedWithVerifierRes.valid).toBe(false);
    expect(
      unverifiedWithVerifierRes.issues.some((i) => i.code === 'UNVERIFIED_WITH_VERIFIER'),
    ).toBe(true);

    // Invalid: legacy verification enum, invalid authorship, and non-HTTPS verifier URL
    raw.authorship = 'robot';
    raw.verification = 'ai-draft';
    raw.verifiedBy = [{ name: 'unsafe', url: 'http://example.com/user' }];
    writeJson(dataPath, raw);
    const schemaErrRes = validateContent(root);
    expect(schemaErrRes.valid).toBe(false);
    expect(schemaErrRes.issues.filter((i) => i.code === 'SCHEMA_ERROR').length).toBeGreaterThanOrEqual(3);
  });

  it('accepts official and community source types and provides localized labels for all SOURCE_TYPES', () => {
    const root = createTempRoot();
    const gameDir = writeMinimalValidGame(root, 'source-types-game');
    const dataPath = path.join(gameDir, 'data.json');
    const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

    raw.sources = [
      { title: 'Official Manual & Store', url: 'https://example.com/official', type: 'official' },
      { title: 'Player Community Review', url: 'https://example.com/reddit', type: 'community' },
      { title: 'Repo Playtest Contribution', url: 'https://github.com/lawlietc/Gameplayloop/blob/main/content/games/sample/contributions/playtest.md', type: 'playtest' },
    ];
    writeJson(dataPath, raw);
    const validRes = validateContent(root);
    expect(validRes.issues).toEqual([]);
    expect(validRes.valid).toBe(true);

    // Every SOURCE_TYPES member must have localized labels in both en and zh
    expect(SOURCE_TYPES).toContain('official');
    expect(SOURCE_TYPES).toContain('community');
    for (const sourceType of SOURCE_TYPES) {
      expect(en.sourceTypes[sourceType]).toBeTruthy();
      expect(zh.sourceTypes[sourceType]).toBeTruthy();
    }

    // Disallowed source type (e.g. store) should fail schema validation
    raw.sources = [{ title: 'Bad Type', url: 'https://example.com/store', type: 'store' }];
    writeJson(dataPath, raw);
    const invalidRes = validateContent(root);
    expect(invalidRes.valid).toBe(false);
    expect(invalidRes.issues.some((i) => i.code === 'SCHEMA_ERROR')).toBe(true);
  });
});
