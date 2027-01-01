import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import {
  filterGames,
  parseCatalogQueryFromSearch,
  type CatalogFacets,
} from '../../lib/filter-games';
import { VERIFICATION_BADGE_STYLES, normalizeBasePath } from '../../lib/constants';
import { CARD_STYLE_STORAGE_KEY, parseCardStylePreference } from '../../lib/preferences';
import HoloCardTuner from './HoloCardTuner';import type { CardStyle } from '../../lib/preferences';
import { NODE_STYLE_MAP } from '../../lib/layout-loop-graph';
import { translateGenre, translatePlatform } from '../../i18n/taxonomy';
import type {
  AuthorshipType,
  GameEntry,
  LoopNodeType,
  SupportedLocale,
  VerificationState,
} from '../../lib/types';

export interface CatalogUiLabels {
  searchPlaceholder: string;
  clearSearchAria: string;
  filterAll: string;
  filterGenre: string;
  filterPlatform: string;
  filterYear: string;
  filterToggleLabel: string;
  filterDrawerTitle: string;
  resetFilters: string;
  resultsCountTemplate: string;
  emptyStateTitle: string;
  emptyStateDesc: string;
  hasMetaLoop: string;
  hasSignatureAndMeta: string;
  hasSignatureOnly: string;
  coreOnly: string;
  noCoverBadge: string;
  cardStyleLabel: string;
  cardStyleClassic: string;
  cardStyleFoil: string;
  catalogStatus: Record<VerificationState, Record<AuthorshipType, { label: string; desc: string }>>;
}

interface GameCatalogProps {
  games: GameEntry[];
  locale: SupportedLocale;
  baseUrl: string;
  facets: CatalogFacets;
  labels: CatalogUiLabels;
}

type FilterKey = 'genre' | 'platform' | 'year';
type LoopTierKey = 'core' | 'meta' | 'signature' | 'full';

/**
 * Gold-foil card pointer tracking: writes CSS custom properties directly on the
 * card element (no React state) so dozens of cards stay cheap to animate.
 */
function trackCardPointer(event: ReactPointerEvent<HTMLElement>) {
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  card.style.setProperty('--glare-x', `${x.toFixed(1)}px`);
  card.style.setProperty('--glare-y', `${y.toFixed(1)}px`);
  card.style.setProperty('--tilt-y', `${(((x / rect.width) - 0.5) * 9).toFixed(2)}deg`);
  card.style.setProperty('--tilt-x', `${(((y / rect.height) - 0.5) * -9).toFixed(2)}deg`);
}

function resetCardPointer(event: ReactPointerEvent<HTMLElement>) {
  const card = event.currentTarget;
  card.style.setProperty('--tilt-x', '0deg');
  card.style.setProperty('--tilt-y', '0deg');
}

function CardStyleIcon({ foil }: { foil: boolean }) {
  if (foil) {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M11.2 2.8l2.05 4.95 4.95 2.05-4.95 2.05L11.2 16.8 9.15 11.85 4.2 9.8l4.95-2.05L11.2 2.8Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M18.3 15.1l.85 2.05 2.05.85-2.05.85-.85 2.05-.85-2.05-2.05-.85 2.05-.85.85-2.05Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.6" y="4.6" width="6.8" height="9" rx="1.3" stroke="currentColor" strokeWidth="1.5" />
      <rect x="13.6" y="4.6" width="6.8" height="9" rx="1.3" stroke="currentColor" strokeWidth="1.5" />
      <path d="M6.2 17.4h11.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function FilterResetIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M13.013 3H2l8 9.46V19l4 2v-8.54l.9-1.055"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m22 3-5 5M17 3l5 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GamepadIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 8.5h11a4.5 4.5 0 0 1 4.35 5.62l-.82 3.12A2.5 2.5 0 0 1 18.61 19a2.5 2.5 0 0 1-2.06-1.08l-1.18-1.72a1.5 1.5 0 0 0-1.24-.65H9.87a1.5 1.5 0 0 0-1.24.65l-1.18 1.72A2.5 2.5 0 0 1 5.39 19a2.5 2.5 0 0 1-2.42-1.76l-.82-3.12A4.5 4.5 0 0 1 6.5 8.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M8 11.25v3.5M6.25 13h3.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="15.5" cy="12" r="0.9" fill="currentColor" />
      <circle cx="17.5" cy="14" r="0.9" fill="currentColor" />
    </svg>
  );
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

function getLoopTierInfo(
  game: GameEntry,
  labels: CatalogUiLabels,
): { tier: LoopTierKey; label: string; dots: number } {
  const hasSig = Boolean(game.loops.signature);
  const hasMeta = Boolean(game.loops.meta);
  if (hasSig && hasMeta) {
    return { tier: 'full', label: labels.hasSignatureAndMeta, dots: 3 };
  }
  if (hasSig) {
    return { tier: 'signature', label: labels.hasSignatureOnly, dots: 2 };
  }
  if (hasMeta) {
    return { tier: 'meta', label: labels.hasMetaLoop, dots: 2 };
  }
  return { tier: 'core', label: labels.coreOnly, dots: 1 };
}

interface FilterDropdownProps {
  label: string;
  allLabel: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  isOpen: boolean;
  onToggle: () => void;
  onSelect: (next: string) => void;
}

function FilterDropdown({
  label,
  allLabel,
  value,
  options,
  isOpen,
  onToggle,
  onSelect,
}: FilterDropdownProps) {
  const selectedLabel = options.find((opt) => opt.value === value)?.label ?? value;
  const isActive = Boolean(value);

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] border px-3 text-[12.5px] font-medium transition-colors"
        style={
          isActive
            ? {
                borderColor: 'var(--border-hud)',
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-primary)',
              }
            : {
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
              }
        }
      >
        <span>{isActive ? `${label}: ${selectedLabel}` : label}</span>
        {isActive ? (
          <span
            role="button"
            tabIndex={0}
            aria-label={`${label}: ${allLabel}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelect('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onSelect('');
              }
            }}
            className="ml-0.5 inline-flex h-[15px] w-[15px] items-center justify-center rounded-full text-[11px] leading-none"
            style={{ backgroundColor: 'rgba(56, 189, 248, 0.2)' }}
          >
            ×
          </span>
        ) : (
          <span className="text-[10px] opacity-65" aria-hidden="true">
            ▾
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute right-0 top-[calc(100%+6px)] z-50 max-h-64 min-w-[168px] overflow-y-auto rounded-xl border p-1.5"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--bg-surface)',
            boxShadow: 'var(--popover-shadow)',
          }}
        >
          <button
            type="button"
            role="option"
            aria-selected={!value}
            onClick={() => onSelect('')}
            className="flex w-full cursor-pointer items-center justify-between rounded-[7px] px-2.5 py-1.5 text-left text-[12.5px] transition-colors"
            style={
              !value
                ? {
                    backgroundColor: 'var(--accent-primary-soft)',
                    color: 'var(--accent-primary)',
                    fontWeight: 600,
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            <span>{allLabel}</span>
            {!value && <span aria-hidden="true">✓</span>}
          </button>
          {options.map((opt) => {
            const selected = value === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => onSelect(opt.value)}
                className="flex w-full cursor-pointer items-center justify-between rounded-[7px] px-2.5 py-1.5 text-left text-[12.5px] transition-colors"
                style={
                  selected
                    ? {
                        backgroundColor: 'var(--accent-primary-soft)',
                        color: 'var(--accent-primary)',
                        fontWeight: 600,
                      }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <span>{opt.label}</span>
                {selected && <span aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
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
  const [year, setYear] = useState('');
  const [openDropdown, setOpenDropdown] = useState<FilterKey | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const [containCovers, setContainCovers] = useState<Record<string, boolean>>({});
  const [urlHydrated, setUrlHydrated] = useState(false);
  const [cardStyle, setCardStyle] = useState<CardStyle>('foil');
  const filterBarRef = useRef<HTMLDivElement>(null);

  // Read the saved card style before first paint so the initial SSR (foil)
  // markup never flashes when the user previously chose classic.
  const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
  useIsomorphicLayoutEffect(() => {
    try {
      const saved = window.localStorage.getItem(CARD_STYLE_STORAGE_KEY);
      if (saved) setCardStyle(parseCardStylePreference(saved));
    } catch {
      /* localStorage unavailable — keep default style */
    }
    document.documentElement.classList.remove('card-style-pending');
  }, []);

  function toggleCardStyle() {
    setCardStyle((prev) => {
      const next: CardStyle = prev === 'foil' ? 'classic' : 'foil';
      try {
        window.localStorage.setItem(CARD_STYLE_STORAGE_KEY, next);
      } catch {
        /* ignore persistence failure */
      }
      return next;
    });
  }

  useEffect(() => {
    const initial = parseCatalogQueryFromSearch(window.location.search);
    if (initial.search) setSearch(initial.search);
    if (initial.genre) setGenre(initial.genre);
    if (initial.platform) setPlatform(initial.platform);
    if (initial.year) setYear(initial.year);
    setUrlHydrated(true);
  }, []);

  useEffect(() => {
    if (!urlHydrated) return;
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    if (genre) params.set('genre', genre);
    if (platform) params.set('platform', platform);
    if (year) params.set('year', year);
    const queryStr = params.toString();
    const nextUrl = `${window.location.pathname}${queryStr ? `?${queryStr}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, [urlHydrated, search, genre, platform, year]);

  useEffect(() => {
    if (!openDropdown) return;
    function handleOutsideClick(event: MouseEvent) {
      if (filterBarRef.current && !filterBarRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openDropdown]);

  const filtered = useMemo(
    () => filterGames(games, { search, genre, platform, year }),
    [games, search, genre, platform, year],
  );

  const genreOptions = useMemo(
    () => facets.genres.map((item) => ({ value: item, label: translateGenre(item, locale) })),
    [facets.genres, locale],
  );
  const platformOptions = useMemo(
    () => facets.platforms.map((item) => ({ value: item, label: translatePlatform(item, locale) })),
    [facets.platforms, locale],
  );
  const yearOptions = useMemo(
    () => facets.years.map((item) => ({ value: String(item), label: String(item) })),
    [facets.years],
  );

  const isFoil = cardStyle === 'foil';
  const cardStyleText = `${labels.cardStyleLabel}: ${isFoil ? labels.cardStyleFoil : labels.cardStyleClassic}`;
  const activeDropdownCount = [genre, platform, year].filter(Boolean).length;
  const hasActiveFilter = Boolean(search.trim() || genre || platform || year);
  const normalizedBase = normalizeBasePath(baseUrl);
  const resultsAriaText = labels.resultsCountTemplate
    .replace('{shown}', String(filtered.length))
    .replace('{total}', String(games.length));

  const inspectCoverRatio = useCallback((gameId: string, img: HTMLImageElement | null) => {
    if (!img || !img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) return;
    const needsContain = img.naturalWidth / img.naturalHeight > 0.78;
    setContainCovers((prev) =>
      prev[gameId] === needsContain ? prev : { ...prev, [gameId]: needsContain },
    );
  }, []);

  function resetAll() {
    setSearch('');
    setGenre('');
    setPlatform('');
    setYear('');
    setOpenDropdown(null);
  }

  function applyQuickSearch(term: string) {
    setSearch(term);
    setGenre('');
    setPlatform('');
    setYear('');
    setOpenDropdown(null);
  }

  const mobileActiveChips: Array<{ key: FilterKey; text: string; onClear: () => void }> = [];
  if (genre) {
    mobileActiveChips.push({
      key: 'genre',
      text: `${labels.filterGenre}: ${translateGenre(genre, locale)}`,
      onClear: () => setGenre(''),
    });
  }
  if (platform) {
    mobileActiveChips.push({
      key: 'platform',
      text: `${labels.filterPlatform}: ${translatePlatform(platform, locale)}`,
      onClear: () => setPlatform(''),
    });
  }
  if (year) {
    mobileActiveChips.push({
      key: 'year',
      text: `${labels.filterYear}: ${year}`,
      onClear: () => setYear(''),
    });
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* Frameless Minimal Filter Bar */}
      <div ref={filterBarRef} className="mb-4 sm:mb-5">
        <div className="flex items-center gap-2.5">
          <div className="relative min-w-0 flex-1">
            <label className="sr-only" htmlFor="catalog-search">
              {labels.searchPlaceholder}
            </label>
            <svg
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              width="15"
              height="15"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
              style={{ color: 'var(--text-muted)' }}
            >
              <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.7" />
              <path
                d="M13.5 13.5L17.5 17.5"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
            <input
              id="catalog-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={labels.searchPlaceholder}
              className="h-10 w-full rounded-[10px] border pl-9 pr-8 text-[13.5px] transition-colors focus:outline-none"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
              }}
            />
            {search.length > 0 && (
              <button
                type="button"
                aria-label={labels.clearSearchAria}
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer px-1.5 py-0.5 text-sm leading-none transition-opacity hover:opacity-80"
                style={{ color: 'var(--text-muted)' }}
              >
                ×
              </button>
            )}
          </div>

          {/* Desktop icon-only reset directly left of Genre */}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetAll}
              aria-label={labels.resetFilters}
              className="hidden h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border transition-colors md:inline-flex"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
              }}
            >
              <FilterResetIcon size={16} />
            </button>
          )}

          {/* Desktop custom dropdown pills */}
          <div className="hidden shrink-0 items-center gap-2 md:flex">
            <FilterDropdown
              label={labels.filterGenre}
              allLabel={labels.filterAll}
              value={genre}
              options={genreOptions}
              isOpen={openDropdown === 'genre'}
              onToggle={() => setOpenDropdown((prev) => (prev === 'genre' ? null : 'genre'))}
              onSelect={(next) => {
                setGenre(next);
                setOpenDropdown(null);
              }}
            />
            <FilterDropdown
              label={labels.filterPlatform}
              allLabel={labels.filterAll}
              value={platform}
              options={platformOptions}
              isOpen={openDropdown === 'platform'}
              onToggle={() => setOpenDropdown((prev) => (prev === 'platform' ? null : 'platform'))}
              onSelect={(next) => {
                setPlatform(next);
                setOpenDropdown(null);
              }}
            />
            <FilterDropdown
              label={labels.filterYear}
              allLabel={labels.filterAll}
              value={year}
              options={yearOptions}
              isOpen={openDropdown === 'year'}
              onToggle={() => setOpenDropdown((prev) => (prev === 'year' ? null : 'year'))}
              onSelect={(next) => {
                setYear(next);
                setOpenDropdown(null);
              }}
            />
          </div>

          {/* Card style switch: classic list vs gold-foil trading card */}
          <button
            type="button"
            onClick={toggleCardStyle}
            aria-pressed={isFoil}
            aria-label={cardStyleText}
            title={cardStyleText}
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border transition-colors"
            style={
              isFoil
                ? {
                    borderColor: 'var(--accent-signature-border)',
                    backgroundColor: 'var(--accent-signature-soft)',
                    color: 'var(--accent-gold)',
                  }
                : {
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }
            }
          >
            <CardStyleIcon foil={isFoil} />
          </button>

          {/* Mobile 1-row filter toggle */}
          <button
            type="button"
            aria-expanded={mobileDrawerOpen}
            onClick={() => setMobileDrawerOpen((prev) => !prev)}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border px-3 text-[12.5px] font-medium transition-colors md:hidden"
            style={
              activeDropdownCount > 0 || mobileDrawerOpen
                ? {
                    borderColor: 'var(--border-hud)',
                    backgroundColor: 'var(--accent-primary-soft)',
                    color: 'var(--accent-primary)',
                  }
                : {
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }
            }
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M2 4h12M4.5 8h7M6.5 12h3"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <span>{labels.filterToggleLabel}</span>
            {activeDropdownCount > 0 && (
              <span
                className="inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 font-mono-meta text-[10px] font-bold"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: '#081018',
                }}
              >
                {activeDropdownCount}
              </span>
            )}
          </button>
        </div>

        {/* Mobile active filter chips row: icon-only reset sits FIRST */}
        {mobileActiveChips.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 md:hidden">
            <button
              type="button"
              onClick={resetAll}
              aria-label={labels.resetFilters}
              className="inline-flex h-[26px] w-[26px] shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
              }}
            >
              <FilterResetIcon size={13} />
            </button>
            {mobileActiveChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onClear}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11.5px]"
                style={{
                  borderColor: 'var(--border-hud)',
                  backgroundColor: 'var(--accent-primary-soft)',
                  color: 'var(--accent-primary)',
                }}
              >
                <span>{chip.text}</span>
                <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
        )}

        {/* Mobile collapsible pill selector panel */}
        {mobileDrawerOpen && (
          <div
            className="mt-2.5 rounded-2xl border p-3.5 md:hidden"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <div
              className="mb-2.5 flex items-center justify-between border-b pb-2"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span
                className="font-mono-meta text-[11px] font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                {labels.filterDrawerTitle}
              </span>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetAll}
                  aria-label={labels.resetFilters}
                  className="inline-flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-md border transition-colors"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-canvas)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <FilterResetIcon size={13} />
                </button>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <div
                  className="mb-1.5 font-mono-meta text-[10.5px] uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {labels.filterGenre}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setGenre('')}
                    className="cursor-pointer rounded-full border px-2.5 py-1 text-xs"
                    style={
                      !genre
                        ? {
                            borderColor: 'var(--border-hud)',
                            backgroundColor: 'var(--accent-primary-soft)',
                            color: 'var(--accent-primary)',
                            fontWeight: 600,
                          }
                        : {
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-canvas)',
                            color: 'var(--text-secondary)',
                          }
                    }
                  >
                    {labels.filterAll}
                  </button>
                  {genreOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setGenre(opt.value)}
                      className="cursor-pointer rounded-full border px-2.5 py-1 text-xs"
                      style={
                        genre === opt.value
                          ? {
                              borderColor: 'var(--border-hud)',
                              backgroundColor: 'var(--accent-primary-soft)',
                              color: 'var(--accent-primary)',
                              fontWeight: 600,
                            }
                          : {
                              borderColor: 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-canvas)',
                              color: 'var(--text-secondary)',
                            }
                      }
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div
                  className="mb-1.5 font-mono-meta text-[10.5px] uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {labels.filterPlatform}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPlatform('')}
                    className="cursor-pointer rounded-full border px-2.5 py-1 text-xs"
                    style={
                      !platform
                        ? {
                            borderColor: 'var(--border-hud)',
                            backgroundColor: 'var(--accent-primary-soft)',
                            color: 'var(--accent-primary)',
                            fontWeight: 600,
                          }
                        : {
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-canvas)',
                            color: 'var(--text-secondary)',
                          }
                    }
                  >
                    {labels.filterAll}
                  </button>
                  {platformOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPlatform(opt.value)}
                      className="cursor-pointer rounded-full border px-2.5 py-1 text-xs"
                      style={
                        platform === opt.value
                          ? {
                              borderColor: 'var(--border-hud)',
                              backgroundColor: 'var(--accent-primary-soft)',
                              color: 'var(--accent-primary)',
                              fontWeight: 600,
                            }
                          : {
                              borderColor: 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-canvas)',
                              color: 'var(--text-secondary)',
                            }
                      }
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div
                  className="mb-1.5 font-mono-meta text-[10.5px] uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {labels.filterYear}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setYear('')}
                    className="cursor-pointer rounded-full border px-2.5 py-1 text-xs"
                    style={
                      !year
                        ? {
                            borderColor: 'var(--border-hud)',
                            backgroundColor: 'var(--accent-primary-soft)',
                            color: 'var(--accent-primary)',
                            fontWeight: 600,
                          }
                        : {
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-canvas)',
                            color: 'var(--text-secondary)',
                          }
                    }
                  >
                    {labels.filterAll}
                  </button>
                  {yearOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setYear(opt.value)}
                      className="cursor-pointer rounded-full border px-2.5 py-1 font-mono-meta text-xs"
                      style={
                        year === opt.value
                          ? {
                              borderColor: 'var(--border-hud)',
                              backgroundColor: 'var(--accent-primary-soft)',
                              color: 'var(--accent-primary)',
                              fontWeight: 600,
                            }
                          : {
                              borderColor: 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-canvas)',
                              color: 'var(--text-secondary)',
                            }
                      }
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Vertical Poster Grid */}
      <div className="flex-1">
        {filtered.length === 0 ? (
          <div
            className="rounded-2xl border px-6 py-16 text-center"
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
                className="mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--btn-bg)',
                  color: 'var(--btn-text)',
                }}
              >
                <FilterResetIcon size={14} />
                {labels.resetFilters}
              </button>
            )}
          </div>
        ) : (
          <div
            className={`grid gap-3 sm:gap-4 ${
              isFoil
                ? 'holo-card-grid'
                : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
            }`}
          >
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
              const useContain = Boolean(containCovers[game.id]);
              const tierInfo = getLoopTierInfo(game, labels);
              const foilTone =
                tierInfo.dots >= 3 ? 'gold' : tierInfo.dots === 2 ? 'violet' : 'azure';
              const cardBackdropStyle =
                isFoil && showCover
                  ? ({ '--card-cover': `url("${game.cover}")` } as CSSProperties)
                  : undefined;

              return (
                <article
                  key={game.id}
                  data-holo-tone={isFoil ? foilTone : undefined}
                  className={`poster-card group relative flex cursor-pointer flex-col overflow-hidden ${
                    isFoil ? 'holo-card rounded-[15px]' : 'rounded-[14px] border'
                  }`}
                  style={
                    isFoil
                      ? undefined
                      : {
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-surface)',
                        }
                  }
                  onPointerMove={isFoil ? trackCardPointer : undefined}
                  onPointerLeave={isFoil ? resetCardPointer : undefined}
                >
                  <div
                    className={`relative flex flex-1 flex-col overflow-hidden rounded-[13px] ${
                      isFoil ? 'holo-card-body' : ''
                    }`}
                    style={cardBackdropStyle}
                  >
                    {/* One continuous blurred cover behind artwork, loop tier strip and caption */}
                    {isFoil && showCover && (
                      <>
                        <div className="holo-card-blur" aria-hidden="true" />
                        <div className="holo-card-scrim" aria-hidden="true" />
                      </>
                    )}

                    {/* Cover stage + centered loop tier strip */}
                    <div
                      className={`relative isolate overflow-hidden ${isFoil ? '' : 'border-b'}`}
                      style={{
                        backgroundColor: isFoil
                          ? 'transparent'
                          : showCover
                            ? 'var(--poster-stage-bg)'
                            : 'var(--bg-subtle)',
                        borderColor: isFoil ? undefined : 'var(--border-subtle)',
                      }}
                    >
                      {showCover && !isFoil && (
                        <div
                          className="poster-stage-blur"
                          style={{ backgroundImage: `url("${game.cover}")` }}
                          aria-hidden="true"
                        />
                      )}

                      <div
                        className={`relative z-10 flex items-center justify-center overflow-hidden ${
                          isFoil
                            ? 'holo-card-stage'
                            : 'aspect-[2/3]'
                        }`}
                      >
                        {showCover ? (
                          <img
                            ref={(node) => inspectCoverRatio(game.id, node)}
                            src={game.cover!}
                            alt={game.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onLoad={(e) => inspectCoverRatio(game.id, e.currentTarget)}
                            onError={() =>
                              setFailedCovers((prev) =>
                                prev[game.id] ? prev : { ...prev, [game.id]: true },
                              )
                            }
                            className={
                              isFoil
                                ? 'holo-card-art block h-auto max-h-full w-auto max-w-full object-contain transition-transform duration-300'
                                : `block h-full w-full transition-transform duration-300 group-hover:scale-[1.03] ${
                                    useContain ? 'object-contain' : 'object-cover'
                                  }`
                            }
                          />
                        ) : (
                          <div className="blueprint-grid flex h-full w-full flex-col items-center justify-center gap-2 p-4">
                            <span
                              className="font-mono-meta text-[9px] uppercase tracking-widest"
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

                        {isFoil && (
                          <span
                            data-tier={tierInfo.tier}
                            className="holo-card-tier poster-tier-badge inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono-meta text-[10px] font-semibold tracking-[0.01em]"
                          >
                            <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                              {Array.from({ length: tierInfo.dots }).map((_, idx) => (
                                <span
                                  key={idx}
                                  className="inline-block h-1 w-1 rounded-full bg-current"
                                />
                              ))}
                            </span>
                            <span>{tierInfo.label}</span>
                          </span>
                        )}
                      </div>

                      {!isFoil && (
                      <div className="relative z-10 flex items-center justify-center px-2 py-1.5 sm:px-2.5">
                        <span
                          data-tier={tierInfo.tier}
                          className="poster-tier-badge inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono-meta text-[10px] font-semibold tracking-[0.01em]"
                        >
                          <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                            {Array.from({ length: tierInfo.dots }).map((_, idx) => (
                              <span
                                key={idx}
                                className="inline-block h-1 w-1 rounded-full bg-current"
                              />
                            ))}
                          </span>
                          <span>{tierInfo.label}</span>
                        </span>
                      </div>
                      )}
                    </div>

                    {/* Foil footer: engraved nameplate on the blurred cover */}
                    {isFoil ? (
                      <div className="holo-card-text">
                        <div className="holo-card-nameplate">
                          <div className="flex items-baseline justify-between gap-1.5">
                            <h2 className="holo-card-title font-display line-clamp-2 min-w-0 flex-1 text-[13px] font-bold leading-snug sm:text-[14px]">
                              <a
                                href={href}
                                className="no-underline focus:outline-none"
                                style={{ color: 'inherit' }}
                              >
                                {game.title}
                              </a>
                            </h2>
                            {game.releaseYear && (
                              <span className="holo-card-serial">{game.releaseYear}</span>
                            )}
                          </div>

                          <span className="holo-card-rule" aria-hidden="true" />

                          <div className="holo-card-foot">
                            <div className="holo-card-typelist relative z-20">
                              {game.genres.slice(0, 2).map((g) => {
                                const label = translateGenre(g, locale);
                                return (
                                  <button
                                    key={g}
                                    type="button"
                                    onClick={() => applyQuickSearch(label)}
                                    className="holo-card-type"
                                  >
                                    <span className="holo-card-type-sep" aria-hidden="true">
                                      ◆
                                    </span>
                                    <span>{label}</span>
                                  </button>
                                );
                              })}
                            </div>

                            <span
                              className="holo-card-seal relative z-20"
                              title={statusTitle}
                            >
                              <span
                                className="holo-card-seal-gem"
                                style={{ color: badge.dot }}
                                aria-hidden="true"
                              />
                              {statusCopy.label}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* Classic text body below unified stage */
                      <div className="flex flex-1 flex-col p-2.5 sm:px-3 sm:pb-3 sm:pt-2.5">
                        <div className="flex items-baseline justify-between gap-1.5">
                          <h2 className="font-display line-clamp-2 min-w-0 flex-1 text-[13px] font-bold leading-snug sm:text-[14px]">
                            <a
                              href={href}
                              className="no-underline after:absolute after:inset-0 after:z-10 focus:outline-none"
                              style={{ color: 'inherit' }}
                            >
                              {game.title}
                            </a>
                          </h2>
                          {game.releaseYear && (
                            <span
                              className="shrink-0 font-mono-meta text-[10.5px] font-medium"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {game.releaseYear}
                            </span>
                          )}
                        </div>

                        <div className="mt-auto flex flex-wrap items-center justify-between gap-1 pt-2">
                          <div className="relative z-20 flex flex-wrap gap-1">
                            {game.genres.slice(0, 2).map((g) => {
                              const label = translateGenre(g, locale);
                              return (
                                <button
                                  key={g}
                                  type="button"
                                  onClick={() => applyQuickSearch(label)}
                                  className="cursor-pointer rounded-[5px] border px-1.5 py-0.5 text-[10.5px] leading-tight transition-opacity hover:opacity-80"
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
                          </div>

                          <span
                            className="relative z-20 inline-flex items-center gap-1 whitespace-nowrap font-mono-meta text-[10px] font-medium"
                            style={{ color: badge.text }}
                            title={statusTitle}
                          >
                            <span
                              className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: badge.dot }}
                            />
                            {statusCopy.label}
                          </span>
                        </div>
                      </div>
                    )}

                    {isFoil && (
                      <>
                        <span className="holo-card-sheen" aria-hidden="true" />
                        <span className="holo-card-glare" aria-hidden="true" />
                        <span className="holo-card-corners" aria-hidden="true" />
                      </>
                    )}
                  </div>

                  {/* Full-card click target for the foil layout (covers cover + meta) */}
                  {isFoil && (
                    <a
                      href={href}
                      tabIndex={-1}
                      aria-hidden="true"
                      className="absolute inset-0 z-10 rounded-[15px] focus:outline-none"
                    />
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Dev-only live tuner for the foil card geometry */}
      {import.meta.env.DEV && <HoloCardTuner />}

      {/* Bottom-right floating minimalist gamepad counter */}
      <div className="pointer-events-none sticky bottom-4 z-20 mt-7 flex justify-end">
        <div
          aria-live="polite"
          aria-label={resultsAriaText}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono-meta text-xs font-semibold tabular-nums backdrop-blur-md"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--floating-bg)',
            color: 'var(--text-primary)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.24)',
          }}
        >
          <span style={{ color: 'var(--accent-primary)' }}>
            <GamepadIcon size={16} />
          </span>
          {hasActiveFilter ? (
            <span>
              {filtered.length}
              <span className="font-medium" style={{ color: 'var(--text-muted)' }}>
                /{games.length}
              </span>
            </span>
          ) : (
            <span>{games.length}</span>
          )}
        </div>
      </div>
    </div>
  );
}
