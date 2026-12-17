import fs from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';
import type {
  GameEntry,
  LocaleLoopCopy,
  RawGameData,
  RawLocaleData,
  RawLoop,
  ResolvedLoop,
  ResolvedSignatureLoop,
  SupportedLocale,
} from './types';

import { GAME_ASSETS_PUBLIC_DIR, normalizeBasePath } from './constants';
import { translateTag } from '../i18n/taxonomy';

export {
  filterGames,
  collectCatalogFacets,
  parseCatalogQueryFromSearch,
  buildCatalogSearchUrl,
  type CatalogFacets,
} from './filter-games';

const DEFAULT_GAMES_DIR = path.resolve(process.cwd(), 'content', 'games');

function resolveImageUrl(
  gameId: string,
  imagePath: string | null | undefined,
  basePath = '/',
): string | null {
  if (!imagePath) return null;
  if (imagePath.startsWith('https://')) {
    return imagePath;
  }
  const cleanRel = imagePath.replace(/^\.\/images\//, '');
  return `${normalizeBasePath(basePath)}${GAME_ASSETS_PUBLIC_DIR}/${gameId}/${cleanRel}`;
}

function resolveLoop(
  gameId: string,
  rawLoop: RawLoop,
  localeLoop: LocaleLoopCopy,
  basePath: string,
): ResolvedLoop {
  return {
    title: localeLoop.title,
    ...(localeLoop.focusSummary ? { focusSummary: localeLoop.focusSummary } : {}),
    nodes: rawLoop.nodes.map((node) => {
      const copy = localeLoop.nodes[node.id];
      const imageUrl = resolveImageUrl(gameId, node.image, basePath);
      return {
        id: node.id,
        type: node.type,
        label: copy?.label ?? node.id,
        detail: copy?.detail,
        ...(imageUrl ? { image: imageUrl } : {}),
      };
    }),
    edges: rawLoop.edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: edge.type ?? 'flow',
      label: localeLoop.edges[edge.id] ?? '',
    })),
  };
}

function readNotes(
  gameDir: string,
  requestedLocale: string,
  defaultLocale: string,
): { html: string | null; fallback: boolean } {
  const requestedPath = path.join(gameDir, `notes.${requestedLocale}.md`);
  if (fs.existsSync(requestedPath)) {
    const md = fs.readFileSync(requestedPath, 'utf8');
    return { html: marked.parse(md, { async: false }), fallback: false };
  }
  const defaultPath = path.join(gameDir, `notes.${defaultLocale}.md`);
  if (defaultLocale !== requestedLocale && fs.existsSync(defaultPath)) {
    const md = fs.readFileSync(defaultPath, 'utf8');
    return { html: marked.parse(md, { async: false }), fallback: true };
  }
  return { html: null, fallback: false };
}

export function listGameIds(gamesRootDir: string = DEFAULT_GAMES_DIR): string[] {
  if (!fs.existsSync(gamesRootDir)) return [];
  return fs
    .readdirSync(gamesRootDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(gamesRootDir, entry.name, 'data.json')))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

export function loadGameById(
  id: string,
  locale: SupportedLocale,
  gamesRootDir: string = DEFAULT_GAMES_DIR,
  basePath = '/',
): GameEntry | null {
  const gameDir = path.join(gamesRootDir, id);
  const dataPath = path.join(gameDir, 'data.json');
  if (!fs.existsSync(dataPath)) return null;

  const rawGame = JSON.parse(fs.readFileSync(dataPath, 'utf8')) as RawGameData;
  const localesDir = path.join(gameDir, 'locales');
  if (!fs.existsSync(localesDir)) return null;

  const availableLocales = fs
    .readdirSync(localesDir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.replace(/\.json$/, ''))
    .sort();

  if (availableLocales.length === 0) return null;

  const resolvedLocale = availableLocales.includes(locale)
    ? locale
    : availableLocales.includes(rawGame.defaultLocale)
      ? rawGame.defaultLocale
      : availableLocales[0];

  const isFallback = resolvedLocale !== locale;

  const localeData = JSON.parse(
    fs.readFileSync(path.join(localesDir, `${resolvedLocale}.json`), 'utf8'),
  ) as RawLocaleData;

  const allTitles: string[] = [];
  const allSummaries: string[] = [];
  const allTagLabelSet = new Set<string>();
  const rawTags = rawGame.tags ?? [];
  for (const tag of rawTags) {
    allTagLabelSet.add(tag);
  }
  for (const loc of availableLocales) {
    const parsed = JSON.parse(
      fs.readFileSync(path.join(localesDir, `${loc}.json`), 'utf8'),
    ) as RawLocaleData;
    allTitles.push(parsed.title);
    allSummaries.push(parsed.summary);
    if (parsed.tags) {
      for (const label of Object.values(parsed.tags)) {
        allTagLabelSet.add(label);
      }
    }
  }

  const tagLabels: Record<string, string> = {};
  for (const tag of rawTags) {
    const label = translateTag(tag, locale, localeData.tags);
    tagLabels[tag] = label;
    allTagLabelSet.add(label);
  }

  const core = resolveLoop(id, rawGame.loops.core, localeData.loops.core, basePath);
  const signature: ResolvedSignatureLoop | null =
    rawGame.loops.signature && localeData.loops.signature
      ? (() => {
          const baseLoop = resolveLoop(
            id,
            rawGame.loops.signature,
            localeData.loops.signature,
            basePath,
          );
          const zoomFrom = rawGame.loops.signature.zoomFrom;
          const zoomFromLabel = zoomFrom
            ? core.nodes.find((node) => node.id === zoomFrom)?.label
            : undefined;
          return {
            ...baseLoop,
            ...(zoomFrom ? { zoomFrom } : {}),
            ...(zoomFromLabel ? { zoomFromLabel } : {}),
          };
        })()
      : null;
  const meta =
    rawGame.loops.meta && localeData.loops.meta
      ? resolveLoop(id, rawGame.loops.meta, localeData.loops.meta, basePath)
      : null;

  const notes = readNotes(gameDir, locale, rawGame.defaultLocale);

  return {
    id: rawGame.id,
    locale,
    resolvedLocale,
    defaultLocale: rawGame.defaultLocale,
    releaseYear: rawGame.releaseYear ?? null,
    curationTrack: rawGame.curationTrack ?? null,
    isFallback,
    availableLocales,
    title: localeData.title,
    allTitles,
    summary: localeData.summary,
    allSummaries,
    genres: rawGame.genres,
    platforms: rawGame.platforms,
    releasePlatforms: rawGame.releasePlatforms ?? [],
    monetization: rawGame.monetization,
    tags: rawTags,
    tagLabels,
    allTagLabels: [...allTagLabelSet],
    coreDrivers: rawGame.coreDrivers ?? [],
    authorship: rawGame.authorship,
    verification: rawGame.verification,
    verifiedBy: rawGame.verifiedBy ?? [],
    playUrl: rawGame.playUrl ?? null,
    cover: resolveImageUrl(id, rawGame.cover, basePath),
    loops: { core, signature, meta },
    notesHtml: notes.html,
    notesFallback: notes.fallback,
    sources: rawGame.sources,
    updatedAt: rawGame.updatedAt,
  };
}

export function loadGames(
  locale: SupportedLocale,
  gamesRootDir: string = DEFAULT_GAMES_DIR,
  basePath = '/',
): GameEntry[] {
  return listGameIds(gamesRootDir)
    .map((id) => loadGameById(id, locale, gamesRootDir, basePath))
    .filter((game): game is GameEntry => game !== null);
}

export function syncGameImageAssets(
  gamesRootDir: string = DEFAULT_GAMES_DIR,
  publicRootDir: string = path.resolve(process.cwd(), 'public'),
): void {
  const publicAssetsRoot = path.join(publicRootDir, GAME_ASSETS_PUBLIC_DIR);
  if (!fs.existsSync(gamesRootDir)) return;
  fs.rmSync(publicAssetsRoot, { recursive: true, force: true });

  for (const gameId of listGameIds(gamesRootDir)) {
    const imagesDir = path.join(gamesRootDir, gameId, 'images');
    if (!fs.existsSync(imagesDir)) continue;

    const webpFiles = fs
      .readdirSync(imagesDir)
      .filter((file) => file.toLowerCase().endsWith('.webp'));
    if (webpFiles.length === 0) continue;

    const targetDir = path.join(publicAssetsRoot, gameId);
    fs.mkdirSync(targetDir, { recursive: true });
    for (const file of webpFiles) {
      fs.copyFileSync(path.join(imagesDir, file), path.join(targetDir, file));
    }
  }
}
