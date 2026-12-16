import { useMemo, useState } from 'react';
import { filterGames, type CatalogFacets } from '../../lib/filter-games';
import { VERIFICATION_BADGE_STYLES, normalizeBasePath } from '../../lib/constants';
import { NODE_STYLE_MAP } from '../../lib/layout-loop-graph';
import {
  translateGenre,
  translateMonetization,
  translatePlatform,
} from '../../i18n/taxonomy';
import type { GameEntry, LoopNodeType, SupportedLocale, VerificationState } from '../../lib/types';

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
  coreOnly: string;
  noCoverBadge: string;
  updatedLabel: string;
  nodesUnit: string;
  verification: Record<VerificationState, { label: string; desc: string }>;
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
  metaTypes,
}: {
  coreTypes: LoopNodeType[];
  metaTypes: LoopNodeType[];
}) {
  const cx = 110;
  const cy = 44;
  const rx = 56;
  const ry = 28;
  const metaRx = 86;
  const metaRy = 35;

  return (
    <svg width="220" height="88" viewBox="0 0 220 88" fill="none" aria-hidden="true">
      {metaTypes.length > 0 && (
        <ellipse
          cx={cx}
          cy={cy}
          rx={metaRx}
          ry={metaRy}
          stroke="var(--orbit-ring-inner)"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
      )}
      <ellipse
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        stroke="var(--orbit-ring)"
        strokeWidth="1.25"
        strokeDasharray="4 4"
      />
      <circle cx={cx} cy={cy} r="3" fill="var(--accent-primary)" opacity="0.7" />
      {coreTypes.map((type, idx) => {
        const angle = -Math.PI * 0.75 + (idx * 2 * Math.PI) / coreTypes.length;
        const x = cx + rx * Math.cos(angle);
        const y = cy + ry * Math.sin(angle);
        return (
          <circle
            key={`core-${idx}`}
            cx={x}
            cy={y}
            r="5"
            fill={NODE_STYLE_MAP[type].accent}
            stroke="var(--bg-surface)"
            strokeWidth="1.5"
          />
        );
      })}
      {metaTypes.map((type, idx) => {
        const angle = -Math.PI * 0.5 + (idx * 2 * Math.PI) / metaTypes.length;
        const x = cx + metaRx * Math.cos(angle);
        const y = cy + metaRy * Math.sin(angle);
        return (
          <circle
            key={`meta-${idx}`}
            cx={x}
            cy={y}
            r="3.5"
            fill={NODE_STYLE_MAP[type].accent}
            opacity="0.85"
          />
        );
      })}
    </svg>
  );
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
            const coreTypes = game.loops.core.nodes.map((n) => n.type);
            const metaTypes = game.loops.meta ? game.loops.meta.nodes.map((n) => n.type) : [];

            return (
              <a
                key={game.id}
                href={href}
                className="hud-frame group flex flex-col overflow-hidden rounded-xl border no-underline transition-all duration-200 hover:-translate-y-0.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                {game.cover ? (
                  <img
                    src={game.cover}
                    alt={game.title}
                    className="h-44 w-full border-b object-cover"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  />
                ) : (
                  <div
                    className="blueprint-grid flex h-40 flex-col justify-between border-b px-5 py-4"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: 'var(--bg-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="font-mono text-[10px] uppercase tracking-widest"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        {labels.noCoverBadge}
                      </span>
                      <span
                        className="font-mono text-[11px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {game.loops.core.nodes.length}
                        {game.loops.meta ? `+${game.loops.meta.nodes.length}` : ''} {labels.nodesUnit} ·{' '}
                        {game.loops.meta ? labels.hasMetaLoop : labels.coreOnly}
                      </span>
                    </div>

                    <div className="flex items-center justify-center">
                      <MiniOrbitalPreview coreTypes={coreTypes} metaTypes={metaTypes} />
                    </div>
                  </div>
                )}

                <div className="flex flex-1 flex-col p-6">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium"
                      style={{
                        backgroundColor: badge.bg,
                        borderColor: badge.border,
                        color: badge.text,
                      }}
                    >
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: badge.dot }}
                      />
                      {labels.verification[game.verification].label}
                    </span>
                    <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {labels.updatedLabel} {game.updatedAt}
                    </span>
                  </div>

                  <h2
                    className="font-display text-2xl font-bold transition-colors"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {game.title}
                  </h2>

                  <p
                    className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {game.summary}
                  </p>

                  <div
                    className="mt-5 flex flex-wrap gap-1.5 border-t pt-4"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {game.genres.slice(0, 3).map((g) => (
                      <span
                        key={g}
                        className="rounded border px-2 py-0.5 text-[11px]"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {translateGenre(g, locale)}
                      </span>
                    ))}
                    {game.platforms.slice(0, 3).map((p) => (
                      <span
                        key={p}
                        className="rounded border px-2 py-0.5 font-mono text-[11px]"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-canvas)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {translatePlatform(p, locale)}
                      </span>
                    ))}
                    {game.monetization.slice(0, 2).map((m) => (
                      <span
                        key={m}
                        className="rounded border px-2 py-0.5 font-mono text-[11px]"
                        style={{
                          borderColor: 'var(--chip-monet-border)',
                          backgroundColor: 'var(--chip-monet-bg)',
                          color: 'var(--chip-monet-text)',
                        }}
                      >
                        {translateMonetization(m, locale)}
                      </span>
                    ))}
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
