import { useEffect, useMemo, useState } from 'react';
import {
  filterGames,
  parseCatalogQueryFromSearch,
  type CatalogFacets,
} from '../../lib/filter-games';
import { VERIFICATION_BADGE_STYLES, normalizeBasePath } from '../../lib/constants';
import { NODE_STYLE_MAP } from '../../lib/layout-loop-graph';
import {
  translateGenre,
  translateMonetization,
  translatePlatform,
} from '../../i18n/taxonomy';
import type {
  AuthorshipType,
  GameEntry,
  LoopNodeType,
  SupportedLocale,
  VerificationState,
} from '../../lib/types';

export interface CatalogUiLabels {
  searchPlaceholder: string;
  filterAll: string;
  filterGenre: string;
  filterPlatform: string;
  filterMonetization: string;
  resetFilters: string;
  resultsCountTemplate: string;
  emptyStateTitle: string;
  emptyStateDesc: string;
  hasMetaLoop: string;
  hasSignatureAndMeta: string;
  hasSignatureOnly: string;
  coreOnly: string;
  noCoverBadge: string;
  updatedLabel: string;
  nodesUnit: string;
  catalogStatus: Record<VerificationState, Record<AuthorshipType, { label: string; desc: string }>>;
}

interface GameCatalogProps {
  games: GameEntry[];
  locale: SupportedLocale;
  baseUrl: string;
  facets: CatalogFacets;
  labels: CatalogUiLabels;
}

function MiniOrbitalPreview({
  coreTypes,
  signatureTypes,
  metaTypes,
}: {
  coreTypes: LoopNodeType[];
  signatureTypes: LoopNodeType[];
  metaTypes: LoopNodeType[];
}) {
  const cx = 56;
  const cy = 56;
  const coreR = 30;
  const sigR = 17;
  const metaR = 44;

  return (
    <svg width="112" height="112" viewBox="0 0 112 112" fill="none" aria-hidden="true">
      {metaTypes.length > 0 && (
        <circle
          cx={cx}
          cy={cy}
          r={metaR}
          stroke="var(--orbit-ring-inner)"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
      )}
      <circle
        cx={cx}
        cy={cy}
        r={coreR}
        stroke="var(--orbit-ring)"
        strokeWidth="1.25"
        strokeDasharray="4 4"
      />
      {signatureTypes.length > 0 && (
        <circle
          cx={cx}
          cy={cy}
          r={sigR}
          stroke="var(--accent-signature-border)"
          strokeWidth="1.15"
          strokeDasharray="2 3"
        />
      )}
      <circle cx={cx} cy={cy} r="3" fill="var(--accent-primary)" opacity="0.75" />
      {coreTypes.map((type, idx) => {
        const angle = -Math.PI * 0.75 + (idx * 2 * Math.PI) / coreTypes.length;
        const x = cx + coreR * Math.cos(angle);
        const y = cy + coreR * Math.sin(angle);
        return (
          <circle
            key={`core-${idx}`}
            cx={x}
            cy={y}
            r="4.5"
            fill={NODE_STYLE_MAP[type].accent}
            stroke="var(--bg-surface)"
            strokeWidth="1.25"
          />
        );
      })}
      {signatureTypes.map((_type, idx) => {
        const angle = -Math.PI * 0.25 + (idx * 2 * Math.PI) / signatureTypes.length;
        const x = cx + sigR * Math.cos(angle);
        const y = cy + sigR * Math.sin(angle);
        return (
          <circle
            key={`sig-${idx}`}
            cx={x}
            cy={y}
            r="3"
            fill="var(--accent-signature)"
            opacity="0.9"
          />
        );
      })}
      {metaTypes.map((type, idx) => {
        const angle = -Math.PI * 0.5 + (idx * 2 * Math.PI) / metaTypes.length;
        const x = cx + metaR * Math.cos(angle);
        const y = cy + metaR * Math.sin(angle);
        return (
          <circle
            key={`meta-${idx}`}
            cx={x}
            cy={y}
            r="3.2"
            fill={NODE_STYLE_MAP[type].accent}
            opacity="0.85"
          />
        );
      })}
    </svg>
  );
}

function getLoopTierLabel(game: GameEntry, labels: CatalogUiLabels): string {
  const hasSig = Boolean(game.loops.signature);
  const hasMeta = Boolean(game.loops.meta);
  if (hasSig && hasMeta) return labels.hasSignatureAndMeta;
  if (hasSig) return labels.hasSignatureOnly;
  if (hasMeta) return labels.hasMetaLoop;
  return labels.coreOnly;
}

function getNodeCountSummary(game: GameEntry): string {
  const counts = [game.loops.core.nodes.length];
  if (game.loops.signature) counts.push(game.loops.signature.nodes.length);
  if (game.loops.meta) counts.push(game.loops.meta.nodes.length);
  return counts.join('+');
}

export default function GameCatalog({
  games,
  locale,
  baseUrl,
  facets,
  labels,
}: GameCatalogProps) {
  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState('');
  const [platform, setPlatform] = useState('');
  const [monetization, setMonetization] = useState('');
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const [urlHydrated, setUrlHydrated] = useState(false);

  useEffect(() => {
    const initial = parseCatalogQueryFromSearch(window.location.search);
    if (initial.search) setSearch(initial.search);
    if (initial.genre) setGenre(initial.genre);
    if (initial.platform) setPlatform(initial.platform);
    if (initial.monetization) setMonetization(initial.monetization);
    setUrlHydrated(true);
  }, []);

  useEffect(() => {
    if (!urlHydrated) return;
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    if (genre) params.set('genre', genre);
    if (platform) params.set('platform', platform);
    if (monetization) params.set('monetization', monetization);
    const queryStr = params.toString();
    const nextUrl = `${window.location.pathname}${queryStr ? `?${queryStr}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, [urlHydrated, search, genre, platform, monetization]);

  const filtered = useMemo(
    () => filterGames(games, { search, genre, platform, monetization }),
    [games, search, genre, platform, monetization],
  );

  const hasActiveFilter = Boolean(search || genre || platform || monetization);
  const normalizedBase = normalizeBasePath(baseUrl);
  const resultsText = labels.resultsCountTemplate
    .replace('{shown}', String(filtered.length))
    .replace('{total}', String(games.length));

  function resetAll() {
    setSearch('');
    setGenre('');
    setPlatform('');
    setMonetization('');
  }

  function applyQuickSearch(term: string) {
    setSearch(term);
    setGenre('');
    setPlatform('');
    setMonetization('');
  }

  return (
    <div className="space-y-8">
      <div
        className="hud-frame rounded-xl border p-4 sm:p-5"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="sr-only" htmlFor="catalog-search">
              {labels.searchPlaceholder}
            </label>
            <input
              id="catalog-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={labels.searchPlaceholder}
              className="w-full rounded-md border px-3.5 py-2 text-sm focus:outline-none"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:col-span-7">
            <select
              aria-label={labels.filterGenre}
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-xs font-medium focus:outline-none"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="">
                {labels.filterGenre}: {labels.filterAll}
              </option>
              {facets.genres.map((item) => (
                <option key={item} value={item}>
                  {translateGenre(item, locale)}
                </option>
              ))}
            </select>

            <select
              aria-label={labels.filterPlatform}
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-xs font-medium focus:outline-none"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="">
                {labels.filterPlatform}: {labels.filterAll}
              </option>
              {facets.platforms.map((item) => (
                <option key={item} value={item}>
                  {translatePlatform(item, locale)}
                </option>
              ))}
            </select>

            <select
              aria-label={labels.filterMonetization}
              value={monetization}
              onChange={(e) => setMonetization(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-xs font-medium focus:outline-none"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="">
                {labels.filterMonetization}: {labels.filterAll}
              </option>
              {facets.monetization.map((item) => (
                <option key={item} value={item}>
                  {translateMonetization(item, locale)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          className="mt-3.5 flex items-center justify-between border-t pt-3 text-xs"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          <span className="font-mono text-[11px]">{resultsText}</span>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetAll}
              className="cursor-pointer font-medium underline underline-offset-4"
              style={{ color: 'var(--accent-primary)' }}
            >
              {labels.resetFilters}
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div
          className="rounded-xl border px-6 py-16 text-center"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <p className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
            {labels.emptyStateTitle}
          </p>
          <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
            {labels.emptyStateDesc}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetAll}
              className="mt-5 cursor-pointer rounded-md px-4 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--btn-bg)',
                color: 'var(--btn-text)',
              }}
            >
              {labels.resetFilters}
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {filtered.map((game) => {
            const href = `${normalizedBase}${locale}/games/${game.id}/`;
            const badge = VERIFICATION_BADGE_STYLES[game.verification];
            const statusCopy = labels.catalogStatus[game.verification][game.authorship];
            const statusTitle =
              game.verifiedBy.length > 0
                ? `${statusCopy.desc} (${game.verifiedBy.map((v) => v.name).join(', ')})`
                : statusCopy.desc;
            const coreTypes = game.loops.core.nodes.map((n) => n.type);
            const signatureTypes = game.loops.signature
              ? game.loops.signature.nodes.map((n) => n.type)
              : [];
            const metaTypes = game.loops.meta ? game.loops.meta.nodes.map((n) => n.type) : [];
            const showCover = Boolean(game.cover && !failedCovers[game.id]);
            const loopTierLabel = getLoopTierLabel(game, labels);
            const nodeSummary = getNodeCountSummary(game);
            const cardPlatforms =
              game.releasePlatforms.length > 0
                ? game.releasePlatforms
                : game.platforms.map((p) => translatePlatform(p, locale));
            const visiblePlatforms = cardPlatforms.slice(0, 4);
            const extraPlatformCount = Math.max(0, cardPlatforms.length - visiblePlatforms.length);

            return (
              <article
                key={game.id}
                className="hud-frame group relative flex flex-row overflow-hidden rounded-xl border transition-all duration-200 hover:-translate-y-0.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <div
                  className="blueprint-grid flex w-28 shrink-0 flex-col items-center justify-center border-r p-2.5 sm:w-36 sm:p-3"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-subtle)',
                  }}
                >
                  {showCover ? (
                    <img
                      src={game.cover!}
                      alt={game.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedCovers((prev) =>
                          prev[game.id] ? prev : { ...prev, [game.id]: true },
                        )
                      }
                      className="max-h-44 w-full rounded-md object-contain shadow-sm transition-transform duration-200 group-hover:scale-[1.02] sm:max-h-48"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1.5">
                      <span
                        className="font-mono text-[9px] uppercase tracking-widest"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        {labels.noCoverBadge}
                      </span>
                      <MiniOrbitalPreview
                        coreTypes={coreTypes}
                        signatureTypes={signatureTypes}
                        metaTypes={metaTypes}
                      />
                    </div>
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium"
                        style={{
                          backgroundColor: badge.bg,
                          borderColor: badge.border,
                          color: badge.text,
                        }}
                        title={statusTitle}
                      >
                        <span
                          className="inline-block h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: badge.dot }}
                        />
                        {statusCopy.label}
                      </span>
                      <span
                        className="rounded-full border px-2 py-0.5 font-mono text-[10px]"
                        style={
                          game.loops.signature
                            ? {
                                borderColor: 'var(--accent-signature-border)',
                                backgroundColor: 'var(--accent-signature-soft)',
                                color: 'var(--accent-signature)',
                              }
                            : {
                                borderColor: 'var(--border-subtle)',
                                backgroundColor: 'var(--bg-elevated)',
                                color: 'var(--text-muted)',
                              }
                        }
                      >
                        {loopTierLabel} · {nodeSummary} {labels.nodesUnit}
                      </span>
                    </div>
                    <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {labels.updatedLabel} {game.updatedAt}
                    </span>
                  </div>

                  <h2
                    className="font-display text-xl font-bold leading-snug transition-colors sm:text-2xl"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <a
                      href={href}
                      className="no-underline after:absolute after:inset-0 focus:outline-none"
                      style={{ color: 'inherit' }}
                    >
                      {game.title}
                    </a>
                  </h2>

                  <p
                    className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed sm:text-sm"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {game.summary}
                  </p>

                  <div
                    className="relative z-10 mt-4 flex flex-wrap gap-1.5 border-t pt-3"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {game.genres.slice(0, 3).map((g) => {
                      const label = translateGenre(g, locale);
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => applyQuickSearch(label)}
                          className="cursor-pointer rounded border px-2 py-0.5 text-[11px] transition-opacity hover:opacity-80"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-elevated)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                    {visiblePlatforms.map((platformLabel) => (
                      <button
                        key={platformLabel}
                        type="button"
                        onClick={() => applyQuickSearch(platformLabel)}
                        className="cursor-pointer rounded border px-2 py-0.5 font-mono text-[11px] transition-opacity hover:opacity-80"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-canvas)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {platformLabel}
                      </button>
                    ))}
                    {extraPlatformCount > 0 && (
                      <span
                        className="rounded border px-1.5 py-0.5 font-mono text-[10px]"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-canvas)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        +{extraPlatformCount}
                      </span>
                    )}
                    {game.monetization.slice(0, 2).map((m) => {
                      const label = translateMonetization(m, locale);
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => applyQuickSearch(label)}
                          className="cursor-pointer rounded border px-2 py-0.5 font-mono text-[11px] transition-opacity hover:opacity-80"
                          style={{
                            borderColor: 'var(--chip-monet-border)',
                            backgroundColor: 'var(--chip-monet-bg)',
                            color: 'var(--chip-monet-text)',
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
