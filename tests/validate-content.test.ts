import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validateContent } from '../src/lib/validate-content';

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
    verification: 'verified',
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
});
