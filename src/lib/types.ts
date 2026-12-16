export const SUPPORTED_LOCALES = ['zh', 'en'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const NODE_TYPES = [
  'action',
  'decision',
  'challenge',
  'reward',
  'progression',
  'social',
  'trigger',
] as const;
export type LoopNodeType = (typeof NODE_TYPES)[number];

export const EDGE_TYPES = ['flow', 'feedback', 'risk'] as const;
export type LoopEdgeType = (typeof EDGE_TYPES)[number];

export const MONETIZATION_MODELS = [
  'Buy-to-Play',
  'F2P',
  'IAP',
  'IAA',
  'DLC',
  'Subscription',
  'Free',
] as const;
export type MonetizationModel = (typeof MONETIZATION_MODELS)[number];

export const VERIFICATION_STATES = ['ai-draft', 'community', 'verified'] as const;
export type VerificationState = (typeof VERIFICATION_STATES)[number];

export const SOURCE_TYPES = ['playtest', 'wiki', 'video', 'article', 'repo'] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export interface RawLoopNode {
  id: string;
  type: LoopNodeType;
  image?: string;
}

export interface RawLoopEdge {
  id: string;
  source: string;
  target: string;
  type?: LoopEdgeType;
}

export interface RawLoop {
  nodes: RawLoopNode[];
  edges: RawLoopEdge[];
}

export interface GameSource {
  title: string;
  url: string;
  type?: SourceType;
}

export interface RawGameData {
  id: string;
  defaultLocale: string;
  genres: string[];
  platforms: string[];
  monetization: MonetizationModel[];
  tags?: string[];
  coreDrivers?: string[];
  verification: VerificationState;
  playUrl?: string | null;
  cover?: string | null;
  loops: {
    core: RawLoop;
    meta: RawLoop | null;
  };
  sources: GameSource[];
  updatedAt: string;
}

export interface LocaleNodeCopy {
  label: string;
  detail?: string;
}

export interface LocaleLoopCopy {
  title: string;
  nodes: Record<string, LocaleNodeCopy>;
  edges: Record<string, string>;
}

export interface RawLocaleData {
  title: string;
  summary: string;
  tags?: Record<string, string>;
  loops: {
    core: LocaleLoopCopy;
    meta?: LocaleLoopCopy | null;
  };
}

export interface ResolvedLoopNode {
  id: string;
  type: LoopNodeType;
  label: string;
  detail?: string;
  image?: string;
}

export interface ResolvedLoopEdge {
  id: string;
  source: string;
  target: string;
  type: LoopEdgeType;
  label: string;
}

export interface ResolvedLoop {
  title: string;
  nodes: ResolvedLoopNode[];
  edges: ResolvedLoopEdge[];
}

export interface GameEntry {
  id: string;
  locale: SupportedLocale;
  resolvedLocale: string;
  defaultLocale: string;
  isFallback: boolean;
  availableLocales: string[];
  title: string;
  allTitles: string[];
  summary: string;
  allSummaries: string[];
  genres: string[];
  platforms: string[];
  monetization: MonetizationModel[];
  tags: string[];
  tagLabels: Record<string, string>;
  allTagLabels: string[];
  coreDrivers: string[];
  verification: VerificationState;
  playUrl: string | null;
  cover: string | null;
  loops: {
    core: ResolvedLoop;
    meta: ResolvedLoop | null;
  };
  notesHtml: string | null;
  notesFallback: boolean;
  sources: GameSource[];
  updatedAt: string;
}

export interface GameFilterQuery {
  search?: string;
  genre?: string;
  platform?: string;
  monetization?: string;
}

export interface ValidationIssue {
  gameId: string;
  file: string;
  code: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  gameCount: number;
  issues: ValidationIssue[];
}
