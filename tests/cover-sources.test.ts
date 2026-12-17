import { describe, expect, it } from 'vitest';
import {
  NINTENDO_ALGOLIA_APP_ID,
  buildIgdbCoverUrl,
  buildNintendoAlgoliaRequest,
  buildPlayStationSearchUrl,
  buildSteamBrowseUrl,
  buildSteamSearchUrl,
  normalizePlayStationCoverUrl,
  parseIgdbGamesResponse,
  parseNintendoAlgoliaResponse,
  parsePlayStationHtmlOrJson,
  parseSteamBrowseCoverCandidates,
  parseSteamGridDbGridsResponse,
  parseSteamSearchResponse,
} from '../src/lib/cover-sources';

describe('Steam cover sources', () => {
  it('builds English/US storesearch URL', () => {
    const url = buildSteamSearchUrl('Vampire Survivors');
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe('https://store.steampowered.com/api/storesearch/');
    expect(parsed.searchParams.get('term')).toBe('Vampire Survivors');
    expect(parsed.searchParams.get('l')).toBe('english');
    expect(parsed.searchParams.get('cc')).toBe('US');
  });

  it('parses storesearch items including id vs appid and filters non-app bundles', () => {
    const results = parseSteamSearchResponse({
      total: 3,
      items: [
        { type: 'app', id: 1794680, name: 'Vampire Survivors' },
        { type: 'bundle', id: 99999, name: 'Vampire Survivors Bundle' },
        { appid: 1145360, name: 'Hades' },
      ],
    });

    expect(results).toEqual([
      { appid: 1794680, name: 'Vampire Survivors' },
      { appid: 1145360, name: 'Hades' },
    ]);
  });

  it('builds IStoreBrowseService GetItems URL with English/US context and include_assets', () => {
    const url = buildSteamBrowseUrl([1794680, 1145360]);
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe(
      'https://api.steampowered.com/IStoreBrowseService/GetItems/v1/',
    );
    const input = JSON.parse(parsed.searchParams.get('input_json') ?? '{}');
    expect(input).toEqual({
      ids: [{ appid: 1794680 }, { appid: 1145360 }],
      context: { language: 'english', country_code: 'US', steam_realm: 1 },
      data_request: { include_assets: true },
    });
  });

  it('parses real Valve GetItems response with relative asset_url_format and hashed library_capsule', () => {
    const payload = {
      response: {
        store_items: [
          {
            appid: 1794680,
            name: 'Vampire Survivors',
            assets: {
              asset_url_format: 'steam/apps/1794680/${FILENAME}?t=1794307910',
              library_capsule: '96947acc36ca29e24084ffb5858062d478c2ce6b/library_capsule.jpg',
              library_capsule_2x: '96947acc36ca29e24084ffb5858062d478c2ce6b/library_capsule_2x.jpg',
            },
          },
        ],
      },
    };

    const candidates = parseSteamBrowseCoverCandidates(payload);
    expect(candidates).toHaveLength(2);
    expect(candidates[0]).toMatchObject({
      source: 'steam',
      title: 'Vampire Survivors',
      gameId: '1794680',
      aspect: 'portrait',
      url: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1794680/96947acc36ca29e24084ffb5858062d478c2ce6b/library_capsule.jpg?t=1794307910',
    });
    expect(candidates[1]).toMatchObject({
      source: 'steam',
      title: 'Vampire Survivors',
      gameId: '1794680',
      aspect: 'portrait',
      url: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1794680/96947acc36ca29e24084ffb5858062d478c2ce6b/library_capsule_2x.jpg?t=1794307910',
    });
  });

  it('handles bare hash library_capsule with {hash}/{filename} format and missing asset_url_format fallback', () => {
    const payload = {
      response: {
        store_items: [
          {
            appid: 1794680,
            name: 'Vampire Survivors',
            assets: {
              asset_url_format:
                'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1794680/{hash}/{filename}',
              library_capsule: '96947acc36ca29e24084ffb5858062d478c2ce6b',
            },
          },
          {
            appid: 620,
            name: 'Portal 2',
            assets: {
              library_capsule: 'abcdef123456',
            },
          },
          {
            appid: 730,
            name: 'Counter-Strike 2',
            assets: {
              asset_url_format: 'steam/apps/730/${FILENAME}',
              library_capsule: 'library_capsule.png',
            },
          },
        ],
      },
    };

    const candidates = parseSteamBrowseCoverCandidates(payload);
    expect(candidates.map((c) => c.url)).toEqual([
      'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1794680/96947acc36ca29e24084ffb5858062d478c2ce6b/library_capsule.jpg',
      'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/620/abcdef123456/library_capsule.jpg',
      'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/730/library_capsule.png',
    ]);
  });

  it('returns empty list on malformed Steam payloads', () => {
    expect(parseSteamBrowseCoverCandidates(null)).toEqual([]);
    expect(parseSteamBrowseCoverCandidates({ response: { store_items: [{ appid: 1 }] } })).toEqual([]);
  });
});

describe('Nintendo eShop US Algolia cover sources', () => {
  it('exposes the public US Algolia App ID and multi-index query request', () => {
    expect(NINTENDO_ALGOLIA_APP_ID).toBe('U3B6GR4UA3');
    const req = buildNintendoAlgoliaRequest('Vampire Survivors');
    expect(req.url).toBe('https://u3b6gr4ua3-dsn.algolia.net/1/indexes/*/queries');
    expect(req.headers['X-Algolia-Application-Id']).toBe('U3B6GR4UA3');
    const body = JSON.parse(req.body);
    expect(body.requests.map((r: { indexName: string }) => r.indexName)).toEqual([
      'store_all_products_en_us',
      'ncom_game_en_us',
    ]);
  });

  it('prioritizes atum-img-lp1.cdn.nintendo.net productImageSquare and falls back cleanly', () => {
    const payload = {
      results: [
        {
          hits: [
            {
              title: 'Header Only Game',
              nsuid: '70010000000001',
              horizontalHeaderImage:
                'https://assets.nintendo.com/image/upload/ncom/en_US/games/switch/h/header-only/hero',
            },
            {
              title: 'Vampire Survivors',
              nsuid: '70010000059002',
              objectID: '7100059002',
              productImageSquare:
                'https://assets.nintendo.com/image/fetch/q_auto/f_auto/https://atum-img-lp1.cdn.nintendo.net/i/c/d188ff9af51645f68aa3d3830db9b810_1024',
            },
            {
              title: 'Boxart Game',
              objectID: 'box-123',
              boxart: '//atum-img-lp1.cdn.nintendo.net/i/c/box123_512',
            },
          ],
        },
      ],
    };

    const candidates = parseNintendoAlgoliaResponse(payload);
    expect(candidates).toHaveLength(3);
    // atum-img-lp1 square images should be prioritized first
    expect(candidates[0]).toMatchObject({
      source: 'eshop',
      title: 'Vampire Survivors',
      gameId: '70010000059002',
      aspect: 'square',
      url: 'https://assets.nintendo.com/image/fetch/q_auto/f_auto/https://atum-img-lp1.cdn.nintendo.net/i/c/d188ff9af51645f68aa3d3830db9b810_1024',
    });
    expect(candidates[1]).toMatchObject({
      source: 'eshop',
      title: 'Boxart Game',
      gameId: 'box-123',
      aspect: 'square',
      url: 'https://atum-img-lp1.cdn.nintendo.net/i/c/box123_512',
    });
    expect(candidates[2]).toMatchObject({
      source: 'eshop',
      title: 'Header Only Game',
      gameId: '70010000000001',
      url: 'https://assets.nintendo.com/image/upload/ncom/en_US/games/switch/h/header-only/hero',
    });
  });
});

describe('PlayStation Store cover sources', () => {
  it('builds PlayStation US chihiro search URL', () => {
    expect(buildPlayStationSearchUrl('Vampire Survivors')).toBe(
      'https://store.playstation.com/store/api/chihiro/00_09_000/tumbler/US/en/999/Vampire%20Survivors?suggested_size=10',
    );
  });

  it('normalizes image.api.playstation.com and vulcan.dl.playstation.net URLs to ?w=600&h=600', () => {
    expect(
      normalizePlayStationCoverUrl(
        'https://image.api.playstation.com/vulcan/ap/rnd/202404/1109/abc.png?w=440&thumb=false',
      ),
    ).toBe('https://image.api.playstation.com/vulcan/ap/rnd/202404/1109/abc.png?w=600&h=600');

    expect(
      normalizePlayStationCoverUrl(
        'http://image.api.playstation.com/vulcan/img/rnd/202010/2618/xyz.jpg',
        800,
      ),
    ).toBe('https://image.api.playstation.com/vulcan/img/rnd/202010/2618/xyz.jpg?w=800&h=800');

    expect(
      normalizePlayStationCoverUrl(
        'https://vulcan.dl.playstation.net/ap/rnd/202404/1109/a331284fd9dc56ec526e49afd7ee41d7aafa697e947816cf.png',
      ),
    ).toBe(
      'https://image.api.playstation.com/vulcan/ap/rnd/202404/1109/a331284fd9dc56ec526e49afd7ee41d7aafa697e947816cf.png?w=600&h=600',
    );
  });

  it('parses PlayStation chihiro JSON preferring type 10 master box art', () => {
    const chihiroPayload = {
      links: [
        {
          id: 'EB0324-PPSA21703_00-0027916840515656',
          name: 'Vampire Survivors',
          bucket: 'games',
          images: [
            {
              type: 12,
              url: 'https://vulcan.dl.playstation.net/ap/rnd/202405/2413/secondary.png',
            },
            {
              type: 10,
              url: 'https://vulcan.dl.playstation.net/ap/rnd/202404/1109/master.png',
            },
          ],
        },
      ],
    };

    const candidates = parsePlayStationHtmlOrJson(chihiroPayload);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({
      source: 'ps',
      title: 'Vampire Survivors',
      gameId: 'EB0324-PPSA21703_00-0027916840515656',
      aspect: 'square',
      dimensions: '600x600',
      url: 'https://image.api.playstation.com/vulcan/ap/rnd/202404/1109/master.png?w=600&h=600',
    });
  });

  it('parses PlayStation HTML payloads with embedded image.api.playstation.com/vulcan URLs', () => {
    const html = `
      <html>
        <body>
          <img src="https://image.api.playstation.com/vulcan/ap/rnd/202206/0720/eEczyEMDd2BLa3dtkGJVE9Id.png?w=230" alt="Elden Ring" />
          <img src="https://image.api.playstation.com/vulcan/ap/rnd/202206/0720/eEczyEMDd2BLa3dtkGJVE9Id.png?w=440" />
        </body>
      </html>
    `;

    const candidates = parsePlayStationHtmlOrJson(html);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({
      source: 'ps',
      aspect: 'square',
      dimensions: '600x600',
      url: 'https://image.api.playstation.com/vulcan/ap/rnd/202206/0720/eEczyEMDd2BLa3dtkGJVE9Id.png?w=600&h=600',
    });
  });
});

describe('IGDB and SteamGridDB optional cover sources', () => {
  it('builds IGDB t_cover_big_2x URL and parses games payload', () => {
    expect(buildIgdbCoverUrl('co4jni')).toBe(
      'https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co4jni.jpg',
    );
    expect(buildIgdbCoverUrl('/co4jni.jpg', 't_cover_big')).toBe(
      'https://images.igdb.com/igdb/image/upload/t_cover_big/co4jni.jpg',
    );

    const candidates = parseIgdbGamesResponse([
      {
        id: 193884,
        name: 'Vampire Survivors',
        cover: { id: 215000, image_id: 'co4jni', width: 600, height: 800 },
      },
      {
        id: 999,
        name: 'No Cover Game',
      },
    ]);

    expect(candidates).toEqual([
      {
        source: 'igdb',
        title: 'Vampire Survivors',
        gameId: '193884',
        url: 'https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co4jni.jpg',
        aspect: 'portrait',
        dimensions: '600x800 (t_cover_big_2x)',
      },
    ]);
  });

  it('parses SteamGridDB grids prioritizing 600x900 portrait grids', () => {
    const payload = {
      success: true,
      data: [
        {
          id: 1,
          url: 'https://cdn2.steamgriddb.com/grid/square.png',
          width: 512,
          height: 512,
          nsfw: false,
        },
        {
          id: 2,
          url: 'https://cdn2.steamgriddb.com/grid/landscape.png',
          width: 920,
          height: 430,
          nsfw: false,
        },
        {
          id: 3,
          url: 'https://cdn2.steamgriddb.com/grid/portrait_600x900.png',
          width: 600,
          height: 900,
          nsfw: false,
        },
        {
          id: 4,
          url: 'https://cdn2.steamgriddb.com/grid/nsfw.png',
          width: 600,
          height: 900,
          nsfw: true,
        },
      ],
    };

    const candidates = parseSteamGridDbGridsResponse(payload, '5291000', 'Vampire Survivors');
    expect(candidates).toHaveLength(2);
    expect(candidates[0]).toMatchObject({
      source: 'sgdb',
      title: 'Vampire Survivors',
      gameId: '5291000',
      url: 'https://cdn2.steamgriddb.com/grid/portrait_600x900.png',
      aspect: 'portrait',
      dimensions: '600x900',
    });
    expect(candidates[1]).toMatchObject({
      source: 'sgdb',
      url: 'https://cdn2.steamgriddb.com/grid/square.png',
      aspect: 'square',
      dimensions: '512x512',
    });
  });
});
