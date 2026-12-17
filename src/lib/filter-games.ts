import type { GameEntry, GameFilterQuery, MonetizationModel } from './types';
import { getAllTermLabels } from '../i18n/taxonomy';

export interface CatalogFacets {
  genres: string[];
  platforms: string[];
  monetization: MonetizationModel[];
}

export function filterGames(games: GameEntry[], query: GameFilterQuery): GameEntry[] {
  const searchTerm = query.search?.trim().toLowerCase() ?? '';
  const genre = query.genre?.trim() ?? '';
  const platform = query.platform?.trim() ?? '';
  const monetization = query.monetization?.trim() ?? '';

  return games.filter((game) => {
    if (genre && !game.genres.includes(genre)) {
      return false;
    }
    if (platform && !game.platforms.includes(platform)) {
      return false;
    }
    if (monetization && !game.monetization.includes(monetization as MonetizationModel)) {
      return false;
    }
    if (searchTerm) {
      const haystack = [
        game.id,
        game.title,
        ...game.allTitles,
        game.summary,
        ...game.allSummaries,
        ...game.tags.flatMap((t) => getAllTermLabels('tags', t)),
        ...game.allTagLabels,
        ...game.genres.flatMap((g) => getAllTermLabels('genres', g)),
        ...game.platforms.flatMap((p) => getAllTermLabels('platforms', p)),
        ...game.releasePlatforms,
        ...game.monetization.flatMap((m) => getAllTermLabels('monetization', m)),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchTerm)) {
        return false;
      }
    }
    return true;
  });
}

export function collectCatalogFacets(games: GameEntry[]): CatalogFacets {
  const genres = new Set<string>();
  const platforms = new Set<string>();
  const monetization = new Set<MonetizationModel>();

  for (const game of games) {
    for (const g of game.genres) genres.add(g);
    for (const p of game.platforms) platforms.add(p);
    for (const m of game.monetization) monetization.add(m);
  }

  return {
    genres: [...genres].sort((a, b) => a.localeCompare(b)),
    platforms: [...platforms].sort((a, b) => a.localeCompare(b)),
    monetization: [...monetization].sort((a, b) => a.localeCompare(b)),
  };
}

export function parseCatalogQueryFromSearch(searchString: string): Required<GameFilterQuery> {
  const params = new URLSearchParams(searchString);
  return {
    search: (params.get('q') ?? '').trim(),
    genre: (params.get('genre') ?? '').trim(),
    platform: (params.get('platform') ?? '').trim(),
    monetization: (params.get('monetization') ?? '').trim(),
  };
}

export function buildCatalogSearchUrl(catalogHref: string, term: string): string {
  const cleanTerm = term.trim();
  if (!cleanTerm) return catalogHref;
  const separator = catalogHref.includes('?') ? '&' : '?';
  return `${catalogHref}${separator}q=${encodeURIComponent(cleanTerm)}`;
}
