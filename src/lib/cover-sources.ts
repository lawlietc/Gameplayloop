export type CoverSource = 'steam' | 'eshop' | 'ps' | 'igdb' | 'sgdb';

export interface CoverCandidate {
  source: CoverSource;
  title: string;
  gameId: string;
  url: string;
  aspect: 'portrait' | 'square';
  dimensions?: string;
  note?: string;
}

export interface SteamSearchItem {
  appid: number;
  name: string;
}

export const DEFAULT_STEAM_CDN_BASE = 'https://shared.fastly.steamstatic.com/store_item_assets';
export const NINTENDO_ALGOLIA_APP_ID = 'U3B6GR4UA3';
export const NINTENDO_ALGOLIA_API_KEY = 'a29c6927638bfd8cee23993e51e721c9';
export const NINTENDO_ALGOLIA_INDEXES = [
  'store_all_products_en_us',
  'ncom_game_en_us',
] as const;

const IMAGE_EXT_REGEX = /\.(jpg|jpeg|png|webp)(\?.*)?$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function normalizeHttpsUrl(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  if (trimmed.startsWith('http://')) {
    return `https://${trimmed.slice('http://'.length)}`;
  }
  return trimmed;
}

// --- Steam ---

export function buildSteamSearchUrl(query: string): string {
  const url = new URL('https://store.steampowered.com/api/storesearch/');
  url.searchParams.set('term', query.trim());
  url.searchParams.set('l', 'english');
  url.searchParams.set('cc', 'US');
  return url.toString();
}

export function parseSteamSearchResponse(payload: unknown): SteamSearchItem[] {
  if (!isRecord(payload) || !Array.isArray(payload.items)) {
    return [];
  }

  const results: SteamSearchItem[] = [];
  const seen = new Set<number>();

  for (const rawItem of payload.items) {
    if (!isRecord(rawItem)) continue;
    const itemType = asNonEmptyString(rawItem.type);
    if (itemType && itemType !== 'app') continue;

    const rawId = rawItem.appid ?? rawItem.id;
    const appid = typeof rawId === 'number' ? rawId : Number(rawId);
    const name = asNonEmptyString(rawItem.name);

    if (!Number.isInteger(appid) || appid <= 0 || !name || seen.has(appid)) continue;
    seen.add(appid);
    results.push({ appid, name });
  }

  return results;
}

export function buildSteamBrowseUrl(appIds: number[]): string {
  const validIds = appIds.filter((id) => Number.isInteger(id) && id > 0);
  const input = {
    ids: validIds.map((appid) => ({ appid })),
    context: {
      language: 'english',
      country_code: 'US',
      steam_realm: 1,
    },
    data_request: {
      include_assets: true,
    },
  };

  const url = new URL('https://api.steampowered.com/IStoreBrowseService/GetItems/v1/');
  url.searchParams.set('input_json', JSON.stringify(input));
  return url.toString();
}

function resolveSteamAssetUrl(
  appid: number,
  assetFormat: string | undefined,
  rawAsset: string,
  defaultFilename: string,
  cdnBaseUrl: string,
): string {
  if (/^(https?:)?\/\//i.test(rawAsset)) {
    return normalizeHttpsUrl(rawAsset);
  }

  const cleanBase = cdnBaseUrl.replace(/\/+$/, '');
  const cleanFormat = assetFormat?.trim()
    ? /^https?:\/\//i.test(assetFormat.trim())
      ? assetFormat.trim()
      : `${cleanBase}/${assetFormat.trim().replace(/^\/+/, '')}`
    : `${cleanBase}/steam/apps/${appid}/\${FILENAME}`;

  const normalizedFormat = normalizeHttpsUrl(cleanFormat);
  const cleanAsset = rawAsset.trim().replace(/^\/+/, '');
  const hasImageExtension = IMAGE_EXT_REGEX.test(cleanAsset);

  if (normalizedFormat.includes('{hash}') && normalizedFormat.includes('{filename}')) {
    if (cleanAsset.includes('/')) {
      const slashIndex = cleanAsset.indexOf('/');
      const hashPart = cleanAsset.slice(0, slashIndex);
      const filePart = cleanAsset.slice(slashIndex + 1) || defaultFilename;
      return normalizedFormat.replace('{hash}', hashPart).replace('{filename}', filePart);
    }
    if (!hasImageExtension) {
      return normalizedFormat.replace('{hash}', cleanAsset).replace('{filename}', defaultFilename);
    }
    return normalizedFormat.replace('/{hash}/{filename}', `/${cleanAsset}`).replace('{filename}', cleanAsset);
  }

  const filenameValue = hasImageExtension ? cleanAsset : `${cleanAsset}/${defaultFilename}`;
  if (normalizedFormat.includes('${FILENAME}')) {
    return normalizedFormat.replace('${FILENAME}', filenameValue);
  }
  if (normalizedFormat.includes('{filename}')) {
    return normalizedFormat.replace('{filename}', filenameValue);
  }

  return `${normalizedFormat.replace(/\/+$/, '')}/${filenameValue}`;
}

export function parseSteamBrowseCoverCandidates(
  payload: unknown,
  options?: { cdnBaseUrl?: string },
): CoverCandidate[] {
  if (!isRecord(payload) || !isRecord(payload.response) || !Array.isArray(payload.response.store_items)) {
    return [];
  }

  const cdnBaseUrl = options?.cdnBaseUrl ?? DEFAULT_STEAM_CDN_BASE;
  const candidates: CoverCandidate[] = [];

  for (const item of payload.response.store_items) {
    if (!isRecord(item) || !isRecord(item.assets)) continue;

    const rawId = item.appid ?? item.id;
    const appid = typeof rawId === 'number' ? rawId : Number(rawId);
    if (!Number.isInteger(appid) || appid <= 0) continue;

    const title = asNonEmptyString(item.name) ?? `Steam App ${appid}`;
    const assetFormat = asNonEmptyString(item.assets.asset_url_format);
    const seenUrls = new Set<string>();

    const variants: Array<{
      value: string | undefined;
      defaultFilename: string;
      dimensions: string;
      note: string;
    }> = [
      {
        value: asNonEmptyString(item.assets.library_capsule),
        defaultFilename: 'library_capsule.jpg',
        dimensions: '300x450 (2:3)',
        note: 'Steam library_capsule (2:3 portrait)',
      },
      {
        value: asNonEmptyString(item.assets.library_capsule_2x),
        defaultFilename: 'library_capsule_2x.jpg',
        dimensions: '600x900 (2:3)',
        note: 'Steam library_capsule_2x (2:3 portrait HD)',
      },
    ];

    for (const variant of variants) {
      if (!variant.value) continue;
      const url = resolveSteamAssetUrl(
        appid,
        assetFormat,
        variant.value,
        variant.defaultFilename,
        cdnBaseUrl,
      );
      if (seenUrls.has(url)) continue;
      seenUrls.add(url);

      candidates.push({
        source: 'steam',
        title,
        gameId: String(appid),
        url,
        aspect: 'portrait',
        dimensions: variant.dimensions,
        note: variant.note,
      });
    }
  }

  return candidates;
}

// --- Nintendo eShop (US Algolia) ---

export function buildNintendoAlgoliaUrl(appId: string = NINTENDO_ALGOLIA_APP_ID): string {
  return `https://${appId.toLowerCase()}-dsn.algolia.net/1/indexes/*/queries`;
}

export function buildNintendoAlgoliaRequest(
  query: string,
  options?: { hitsPerPage?: number; indexNames?: readonly string[] },
): { url: string; headers: Record<string, string>; body: string } {
  const hitsPerPage = options?.hitsPerPage ?? 5;
  const indexNames = options?.indexNames ?? NINTENDO_ALGOLIA_INDEXES;
  const encodedParams = new URLSearchParams({
    query: query.trim(),
    hitsPerPage: String(hitsPerPage),
  }).toString();

  return {
    url: buildNintendoAlgoliaUrl(),
    headers: {
      'Content-Type': 'application/json',
      'X-Algolia-Application-Id': NINTENDO_ALGOLIA_APP_ID,
      'X-Algolia-API-Key': NINTENDO_ALGOLIA_API_KEY,
    },
    body: JSON.stringify({
      requests: indexNames.map((indexName) => ({
        indexName,
        params: encodedParams,
      })),
    }),
  };
}

function normalizeNintendoImageUrl(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^(https?:)?\/\//i.test(trimmed)) {
    return normalizeHttpsUrl(trimmed);
  }
  if (trimmed.startsWith('/image/')) {
    return `https://assets.nintendo.com${trimmed}`;
  }
  if (trimmed.startsWith('/')) {
    return `https://www.nintendo.com${trimmed}`;
  }
  if (trimmed.startsWith('ncom/') || trimmed.startsWith('store/')) {
    return `https://assets.nintendo.com/image/upload/q_auto/f_auto/${trimmed}`;
  }
  return undefined;
}

export function parseNintendoAlgoliaResponse(payload: unknown): CoverCandidate[] {
  if (!isRecord(payload)) return [];

  const hitLists: unknown[][] = [];
  if (Array.isArray(payload.results)) {
    for (const result of payload.results) {
      if (isRecord(result) && Array.isArray(result.hits)) {
        hitLists.push(result.hits);
      }
    }
  } else if (Array.isArray(payload.hits)) {
    hitLists.push(payload.hits);
  }

  interface RankedCandidate {
    priority: number;
    candidate: CoverCandidate;
  }

  const ranked: RankedCandidate[] = [];
  const seenUrls = new Set<string>();

  for (const hits of hitLists) {
    for (const hit of hits) {
      if (!isRecord(hit)) continue;
      if (hit.isOnlyDlc === true) continue;

      const topLevelCategoryCode = asNonEmptyString(hit.topLevelCategoryCode);
      if (topLevelCategoryCode && topLevelCategoryCode !== 'GAMES') continue;

      const title = asNonEmptyString(hit.title);
      const gameId = asNonEmptyString(hit.nsuid) ?? asNonEmptyString(hit.objectID);
      if (!title || !gameId) continue;

      const squareRaw = asNonEmptyString(hit.productImageSquare);
      const boxartRaw = asNonEmptyString(hit.boxart);
      const headerRaw = asNonEmptyString(hit.horizontalHeaderImage);

      let chosenUrl: string | undefined;
      let priority = 3;
      let dimensions = '1:1 square';
      let note = 'Nintendo eShop square icon';

      if (squareRaw) {
        chosenUrl = normalizeNintendoImageUrl(squareRaw);
        priority = chosenUrl?.includes('atum-img-lp1.cdn.nintendo.net') ? 0 : 1;
        if (chosenUrl?.includes('_1024')) {
          dimensions = '1024x1024 (1:1)';
        }
      } else if (boxartRaw) {
        chosenUrl = normalizeNintendoImageUrl(boxartRaw);
        priority = chosenUrl?.includes('atum-img-lp1.cdn.nintendo.net') ? 0 : 2;
        note = 'Nintendo eShop boxart';
      } else if (headerRaw) {
        chosenUrl = normalizeNintendoImageUrl(headerRaw);
        priority = 4;
        dimensions = '16:9 header fallback';
        note = 'Fallback horizontalHeaderImage (square artwork missing)';
      }

      if (!chosenUrl || seenUrls.has(chosenUrl)) continue;
      seenUrls.add(chosenUrl);

      ranked.push({
        priority,
        candidate: {
          source: 'eshop',
          title,
          gameId,
          url: chosenUrl,
          aspect: 'square',
          dimensions,
          note,
        },
      });
    }
  }

  ranked.sort((a, b) => a.priority - b.priority);
  return ranked.map((entry) => entry.candidate);
}

// --- PlayStation Store ---

export function buildPlayStationSearchUrl(query: string, suggestedSize = 10): string {
  return `https://store.playstation.com/store/api/chihiro/00_09_000/tumbler/US/en/999/${encodeURIComponent(query.trim())}?suggested_size=${suggestedSize}`;
}

export function normalizePlayStationCoverUrl(rawUrl: string, size = 600): string {
  const httpsUrl = normalizeHttpsUrl(rawUrl);
  try {
    const parsed = new URL(httpsUrl);
    if (parsed.hostname === 'vulcan.dl.playstation.net') {
      const normalized = new URL(`https://image.api.playstation.com/vulcan${parsed.pathname}`);
      normalized.searchParams.set('w', String(size));
      normalized.searchParams.set('h', String(size));
      return normalized.toString();
    }
    if (parsed.hostname === 'image.api.playstation.com') {
      parsed.search = '';
      parsed.searchParams.set('w', String(size));
      parsed.searchParams.set('h', String(size));
      return parsed.toString();
    }
    return httpsUrl;
  } catch {
    return httpsUrl;
  }
}

function isPlayStationImageUrl(url: string): boolean {
  return (
    url.includes('image.api.playstation.com/vulcan/') ||
    url.includes('vulcan.dl.playstation.net/')
  );
}

function pickBestChihiroImage(images: unknown[]): string | undefined {
  const validImages = images
    .filter((img): img is Record<string, unknown> => isRecord(img) && typeof img.url === 'string')
    .filter((img) => isPlayStationImageUrl(img.url as string));

  if (validImages.length === 0) return undefined;
  // Chihiro type 10 is the primary square store tile / master key art.
  const type10 = validImages.find((img) => img.type === 10);
  return (type10?.url as string) ?? (validImages[0].url as string);
}

function extractPlayStationCandidatesFromObject(
  root: unknown,
  candidates: CoverCandidate[],
  seenUrls: Set<string>,
): void {
  if (!isRecord(root)) return;

  // 1. Chihiro tumbler response: { links: [{ id, name, bucket, images: [...] }] }
  if (Array.isArray(root.links)) {
    for (const link of root.links) {
      if (!isRecord(link) || !Array.isArray(link.images)) continue;
      const bucket = asNonEmptyString(link.bucket);
      if (bucket && bucket !== 'games') continue;

      const rawImageUrl = pickBestChihiroImage(link.images);
      if (!rawImageUrl) continue;

      const url = normalizePlayStationCoverUrl(rawImageUrl, 600);
      if (seenUrls.has(url)) continue;
      seenUrls.add(url);

      candidates.push({
        source: 'ps',
        title: asNonEmptyString(link.name) ?? 'PlayStation Game',
        gameId: asNonEmptyString(link.id) ?? 'ps-unknown',
        url,
        aspect: 'square',
        dimensions: '600x600',
        note: 'PlayStation Store master square cover',
      });
    }
  }

  // 2. Generic / Apollo / GraphQL media structures
  const visited = new Set<unknown>();
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object' || visited.has(node)) return;
    visited.add(node);

    if (Array.isArray(node)) {
      for (const entry of node) walk(entry);
      return;
    }

    const obj = node as Record<string, unknown>;
    if (Array.isArray(obj.media)) {
      const title = asNonEmptyString(obj.name) ?? asNonEmptyString(obj.title) ?? 'PlayStation Title';
      const gameId = asNonEmptyString(obj.id) ?? asNonEmptyString(obj.npTitleId) ?? 'ps-title';
      const mediaEntries = obj.media.filter((m): m is Record<string, unknown> => isRecord(m));
      const preferred =
        mediaEntries.find(
          (m) =>
            typeof m.url === 'string' &&
            isPlayStationImageUrl(m.url) &&
            ['MASTER', 'GAMEHUB_COVER_ART', 'EDITION_KEY_ART'].includes(String(m.role ?? '')),
        ) ?? mediaEntries.find((m) => typeof m.url === 'string' && isPlayStationImageUrl(m.url));

      if (preferred && typeof preferred.url === 'string') {
        const url = normalizePlayStationCoverUrl(preferred.url, 600);
        if (!seenUrls.has(url)) {
          seenUrls.add(url);
          candidates.push({
            source: 'ps',
            title,
            gameId,
            url,
            aspect: 'square',
            dimensions: '600x600',
            note: 'PlayStation Store square cover',
          });
        }
      }
    }

    for (const val of Object.values(obj)) {
      walk(val);
    }
  };

  walk(root);
}

export function parsePlayStationHtmlOrJson(input: string | unknown): CoverCandidate[] {
  const candidates: CoverCandidate[] = [];
  const seenUrls = new Set<string>();

  if (typeof input !== 'string') {
    extractPlayStationCandidatesFromObject(input, candidates, seenUrls);
    return candidates;
  }

  const trimmed = input.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      extractPlayStationCandidatesFromObject(parsed, candidates, seenUrls);
      if (candidates.length > 0) return candidates;
    } catch {
      // Fall through to HTML/regex extraction.
    }
  }

  const nextDataMatch = trimmed.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
  if (nextDataMatch?.[1]) {
    try {
      const parsed: unknown = JSON.parse(nextDataMatch[1]);
      extractPlayStationCandidatesFromObject(parsed, candidates, seenUrls);
    } catch {
      // Ignore malformed __NEXT_DATA__ and fall back to URL scan.
    }
  }

  const urlRegex = /https?:\/\/image\.api\.playstation\.com\/vulcan\/[^\s"'<>\\]+/gi;
  for (const match of trimmed.matchAll(urlRegex)) {
    const url = normalizePlayStationCoverUrl(match[0], 600);
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);
    candidates.push({
      source: 'ps',
      title: 'PlayStation Store Result',
      gameId: 'ps-html',
      url,
      aspect: 'square',
      dimensions: '600x600',
      note: 'Extracted from PlayStation Store HTML',
    });
  }

  return candidates;
}

// --- IGDB (Optional, requires IGDB_CLIENT_ID + IGDB_ACCESS_TOKEN) ---

export function buildIgdbCoverUrl(imageId: string, size = 't_cover_big_2x'): string {
  const cleanId = imageId
    .trim()
    .replace(/^\/+/, '')
    .replace(/\.(jpg|jpeg|png|webp)$/i, '');
  return `https://images.igdb.com/igdb/image/upload/${size}/${cleanId}.jpg`;
}

export function parseIgdbGamesResponse(payload: unknown): CoverCandidate[] {
  const games = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.games)
      ? payload.games
      : [];

  const candidates: CoverCandidate[] = [];

  for (const game of games) {
    if (!isRecord(game) || !isRecord(game.cover)) continue;
    const imageId = asNonEmptyString(game.cover.image_id);
    const title = asNonEmptyString(game.name);
    const gameId = game.id !== undefined ? String(game.id) : undefined;
    if (!imageId || !title || !gameId) continue;

    const width = typeof game.cover.width === 'number' ? game.cover.width : undefined;
    const height = typeof game.cover.height === 'number' ? game.cover.height : undefined;
    const dimensions = width && height ? `${width}x${height} (t_cover_big_2x)` : 't_cover_big_2x';

    candidates.push({
      source: 'igdb',
      title,
      gameId,
      url: buildIgdbCoverUrl(imageId, 't_cover_big_2x'),
      aspect: 'portrait',
      dimensions,
    });
  }

  return candidates;
}

// --- SteamGridDB (Optional, requires STEAMGRIDDB_API_KEY) ---

export function parseSteamGridDbGridsResponse(
  payload: unknown,
  gameId: string,
  title: string,
): CoverCandidate[] {
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    return [];
  }

  interface RankedGrid {
    priority: number;
    candidate: CoverCandidate;
  }

  const ranked: RankedGrid[] = [];
  const seenUrls = new Set<string>();

  for (const grid of payload.data) {
    if (!isRecord(grid)) continue;
    if (grid.nsfw === true) continue;

    const rawUrl = asNonEmptyString(grid.url);
    if (!rawUrl) continue;
    const url = normalizeHttpsUrl(rawUrl);
    if (seenUrls.has(url)) continue;

    const width = typeof grid.width === 'number' ? grid.width : 0;
    const height = typeof grid.height === 'number' ? grid.height : 0;
    if (width > 0 && height > 0 && width > height) {
      // Skip landscape banners; only portrait or square covers are valid.
      continue;
    }

    seenUrls.add(url);
    const is600x900 = width === 600 && height === 900;
    const isPortrait = height > width || (width === 0 && height === 0);
    const priority = is600x900 ? 0 : isPortrait ? 1 : 2;

    ranked.push({
      priority,
      candidate: {
        source: 'sgdb',
        title,
        gameId,
        url,
        aspect: isPortrait ? 'portrait' : 'square',
        dimensions: width > 0 && height > 0 ? `${width}x${height}` : undefined,
        note: asNonEmptyString(grid.style) ? `SteamGridDB (${grid.style})` : undefined,
      },
    });
  }

  ranked.sort((a, b) => a.priority - b.priority);
  return ranked.map((entry) => entry.candidate);
}
