import {
  type CoverCandidate,
  type CoverSource,
  buildNintendoAlgoliaRequest,
  buildPlayStationSearchUrl,
  buildSteamBrowseUrl,
  buildSteamSearchUrl,
  parseIgdbGamesResponse,
  parseNintendoAlgoliaResponse,
  parsePlayStationHtmlOrJson,
  parseSteamBrowseCoverCandidates,
  parseSteamGridDbGridsResponse,
  parseSteamSearchResponse,
} from '../src/lib/cover-sources';

type SourceOption = 'all' | CoverSource;

interface CliOptions {
  query: string;
  source: SourceOption;
  sourceExplicit: boolean;
  appId?: number;
  checkReachability: boolean;
  help: boolean;
}

interface ReachabilityResult {
  ok: boolean;
  label: string;
  mirrorUrl?: string;
}

const VALID_SOURCES = new Set<SourceOption>(['all', 'steam', 'eshop', 'ps', 'igdb', 'sgdb']);
const REQUEST_TIMEOUT_MS = 10_000;
const HEAD_TIMEOUT_MS = 8_000;
const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function printUsage(): void {
  console.log(`Usage:
  pnpm fetch:cover "<game name>" [--source all|steam|eshop|ps|igdb|sgdb] [--appid <steamAppId>] [--no-check]

Examples:
  pnpm fetch:cover "Vampire Survivors"
  pnpm fetch:cover "Vampire Survivors" --source steam --appid 1794680
  pnpm fetch:cover "Hollow Knight" --source eshop --no-check`);
}

function parseCliArgs(argv: string[]): CliOptions {
  const positionals: string[] = [];
  let source: SourceOption = 'all';
  let sourceExplicit = false;
  let appId: number | undefined;
  let checkReachability = true;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      help = true;
      continue;
    }
    if (arg === '--no-check') {
      checkReachability = false;
      continue;
    }
    if (arg === '--source' || arg.startsWith('--source=')) {
      const value = arg === '--source' ? argv[++i] : arg.slice('--source='.length);
      if (!value || !VALID_SOURCES.has(value as SourceOption)) {
        throw new Error(`Invalid --source "${value ?? ''}". Expected: all|steam|eshop|ps|igdb|sgdb`);
      }
      source = value as SourceOption;
      sourceExplicit = true;
      continue;
    }
    if (arg === '--appid' || arg.startsWith('--appid=')) {
      const value = arg === '--appid' ? argv[++i] : arg.slice('--appid='.length);
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`Invalid --appid "${value ?? ''}". Expected a positive integer Steam AppID.`);
      }
      appId = parsed;
      continue;
    }
    if (arg.startsWith('-')) {
      throw new Error(`Unknown flag "${arg}".`);
    }
    positionals.push(arg);
  }

  return {
    query: positionals.join(' ').trim(),
    source,
    sourceExplicit,
    appId,
    checkReachability,
    help,
  };
}

async function fetchJson(url: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      'User-Agent': DEFAULT_USER_AGENT,
      Accept: 'application/json',
      ...init?.headers,
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }
  return res.json();
}

async function fetchSteamCandidates(query: string, appId?: number): Promise<CoverCandidate[]> {
  let appIds: number[] = [];
  if (appId !== undefined) {
    appIds = [appId];
  } else {
    const searchPayload = await fetchJson(buildSteamSearchUrl(query));
    const matches = parseSteamSearchResponse(searchPayload);
    appIds = matches.slice(0, 3).map((item) => item.appid);
  }

  if (appIds.length === 0) return [];
  const browsePayload = await fetchJson(buildSteamBrowseUrl(appIds));
  return parseSteamBrowseCoverCandidates(browsePayload);
}

async function fetchNintendoCandidates(query: string): Promise<CoverCandidate[]> {
  if (!query) return [];
  const req = buildNintendoAlgoliaRequest(query, { hitsPerPage: 5 });
  const payload = await fetchJson(req.url, {
    method: 'POST',
    headers: req.headers,
    body: req.body,
  });
  return parseNintendoAlgoliaResponse(payload).slice(0, 5);
}

async function fetchPlayStationCandidates(query: string): Promise<CoverCandidate[]> {
  if (!query) return [];
  const payload = await fetchJson(buildPlayStationSearchUrl(query, 10), {
    headers: {
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });
  return parsePlayStationHtmlOrJson(payload).slice(0, 5);
}

async function fetchIgdbCandidates(query: string): Promise<CoverCandidate[]> {
  if (!query) return [];
  const clientId = process.env.IGDB_CLIENT_ID?.trim();
  const accessToken = process.env.IGDB_ACCESS_TOKEN?.trim();
  if (!clientId || !accessToken) {
    return [];
  }

  const escapedQuery = query.replace(/"/g, '\\"');
  const payload = await fetchJson('https://api.igdb.com/v4/games', {
    method: 'POST',
    headers: {
      'Client-ID': clientId,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'text/plain',
    },
    body: `search "${escapedQuery}"; fields id,name,cover.image_id,cover.width,cover.height; limit 5;`,
  });
  return parseIgdbGamesResponse(payload);
}

async function fetchSteamGridDbCandidates(query: string): Promise<CoverCandidate[]> {
  if (!query) return [];
  const apiKey = process.env.STEAMGRIDDB_API_KEY?.trim();
  if (!apiKey) {
    return [];
  }

  const authHeaders = { Authorization: `Bearer ${apiKey}` };
  const searchUrl = `https://www.steamgriddb.com/api/v2/search/autocomplete/${encodeURIComponent(query)}`;
  const searchPayload = (await fetchJson(searchUrl, { headers: authHeaders })) as {
    data?: Array<{ id?: number; name?: string }>;
  };

  const firstMatch = searchPayload?.data?.[0];
  if (!firstMatch?.id) return [];

  const gridsUrl = `https://www.steamgriddb.com/api/v2/grids/game/${firstMatch.id}`;
  const gridsPayload = await fetchJson(gridsUrl, { headers: authHeaders });
  return parseSteamGridDbGridsResponse(
    gridsPayload,
    String(firstMatch.id),
    firstMatch.name ?? query,
  ).slice(0, 5);
}

async function probeUrl(url: string): Promise<{ ok: boolean; status?: number; error?: string }> {
  try {
    let res = await fetch(url, {
      method: 'HEAD',
      signal: AbortSignal.timeout(HEAD_TIMEOUT_MS),
      headers: { 'User-Agent': DEFAULT_USER_AGENT },
    });
    if (res.status === 405) {
      await res.body?.cancel().catch(() => {});
      res = await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(HEAD_TIMEOUT_MS),
        headers: {
          'User-Agent': DEFAULT_USER_AGENT,
          Range: 'bytes=0-0',
        },
      });
    }
    await res.body?.cancel().catch(() => {});
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
    };
  } catch (err) {
    const cause = (err as { cause?: { code?: string; message?: string } })?.cause;
    const detail = cause?.code ?? (err instanceof Error ? err.message : String(err));
    return { ok: false, error: detail };
  }
}

async function checkCandidateReachability(url: string): Promise<ReachabilityResult> {
  const primary = await probeUrl(url);
  if (primary.ok) {
    return { ok: true, label: `[OK ${primary.status ?? 200}]` };
  }

  // Some networks reset TLS connections to Steam's Fastly edge; verify Akamai mirror if so.
  if (url.startsWith('https://shared.fastly.steamstatic.com/')) {
    const mirrorUrl = url.replace(
      'https://shared.fastly.steamstatic.com/',
      'https://shared.akamai.steamstatic.com/',
    );
    const mirror = await probeUrl(mirrorUrl);
    if (mirror.ok) {
      const reason = primary.status ? `status ${primary.status}` : (primary.error ?? 'network error');
      return {
        ok: true,
        label: `[WARN fastly ${reason}; AKAMAI OK ${mirror.status ?? 200}]`,
        mirrorUrl,
      };
    }
  }

  if (primary.status !== undefined) {
    return { ok: false, label: `[WARN ${primary.status}]` };
  }
  return { ok: false, label: `[WARN ${primary.error ?? 'unreachable'}]` };
}

function formatRatio(candidate: CoverCandidate): string {
  const ratio = candidate.aspect === 'portrait' ? 'portrait 2:3/3:4' : 'square 1:1';
  return candidate.dimensions ? `${ratio}, ${candidate.dimensions}` : ratio;
}

async function run(): Promise<void> {
  const options = parseCliArgs(process.argv.slice(2));
  if (options.help) {
    printUsage();
    return;
  }

  if (!options.query && options.appId === undefined) {
    printUsage();
    process.exit(1);
  }

  const effectiveSource: SourceOption =
    !options.sourceExplicit && options.appId !== undefined && !options.query
      ? 'steam'
      : options.source;

  const sourcesToRun: CoverSource[] =
    effectiveSource === 'all'
      ? ['steam', 'eshop', 'ps', 'igdb', 'sgdb']
      : [effectiveSource];

  const allCandidates: CoverCandidate[] = [];

  for (const source of sourcesToRun) {
    if (source === 'igdb' && (!process.env.IGDB_CLIENT_ID || !process.env.IGDB_ACCESS_TOKEN)) {
      if (effectiveSource === 'igdb') {
        console.log('[SKIP igdb] Set IGDB_CLIENT_ID and IGDB_ACCESS_TOKEN to query IGDB.');
      }
      continue;
    }
    if (source === 'sgdb' && !process.env.STEAMGRIDDB_API_KEY) {
      if (effectiveSource === 'sgdb') {
        console.log('[SKIP sgdb] Set STEAMGRIDDB_API_KEY to query SteamGridDB.');
      }
      continue;
    }

    if (source !== 'steam' && !options.query) {
      continue;
    }

    try {
      let found: CoverCandidate[] = [];
      if (source === 'steam') {
        found = await fetchSteamCandidates(options.query, options.appId);
      } else if (source === 'eshop') {
        found = await fetchNintendoCandidates(options.query);
      } else if (source === 'ps') {
        found = await fetchPlayStationCandidates(options.query);
      } else if (source === 'igdb') {
        found = await fetchIgdbCandidates(options.query);
      } else if (source === 'sgdb') {
        found = await fetchSteamGridDbCandidates(options.query);
      }
      allCandidates.push(...found);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[ERROR ${source}] ${msg}`);
    }
  }

  if (allCandidates.length === 0) {
    console.log('No cover candidates found.');
    return;
  }

  const reachabilityResults = options.checkReachability
    ? await Promise.all(allCandidates.map((candidate) => checkCandidateReachability(candidate.url)))
    : allCandidates.map<ReachabilityResult>(() => ({ ok: true, label: '[SKIP check]' }));

  for (let i = 0; i < allCandidates.length; i += 1) {
    const candidate = allCandidates[i];
    const check = reachabilityResults[i];
    const noteSuffix = candidate.note ? ` — ${candidate.note}` : '';
    console.log(
      `${check.label} [${candidate.source}] ${candidate.title} (id: ${candidate.gameId}) | ${formatRatio(candidate)}${noteSuffix}`,
    );
    console.log(`  "cover": "${candidate.url}"`);
    if (check.mirrorUrl) {
      console.log(`  "cover" (akamai mirror): "${check.mirrorUrl}"`);
    }
  }
}

run().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
