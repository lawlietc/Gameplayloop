import type {
  AuthorshipType,
  LoopEdgeType,
  LoopNodeType,
  SourceType,
  VerificationState,
} from '../lib/types';

export interface UiDictionary {
  siteName: string;
  tagline: string;
  navCatalog: string;
  heroEyebrow: string;
  heroTitle: string;
  localeAutoLabel: string;
  localeEnLabel: string;
  localeZhLabel: string;
  localeMenuAria: string;
  themeAutoLabel: string;
  themeDarkLabel: string;
  themeLightLabel: string;
  themeMenuAria: string;
  viewLoopLabel: string;
  viewFlowLabel: string;
  canvasDragEnable: string;
  canvasDragDisable: string;
  canvasDragEnabledToast: string;
  canvasDragDisabledToast: string;
  canvasResetView: string;
  coreLoopBadge: string;
  signatureLoopBadge: string;
  metaLoopBadge: string;
  detailTocAria: string;
  detailTocCore: string;
  detailTocSignature: string;
  detailTocMeta: string;
  detailTocNotes: string;
  zoomFromLabel: (nodeLabel: string) => string;
  jumpToSignature: string;
  backToCatalog: string;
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
  updatedLabel: string;
  playDemo: string;
  hasMetaLoop: string;
  hasSignatureAndMeta: string;
  hasSignatureOnly: string;
  coreOnly: string;
  noMetaShort: string;
  nodesUnit: string;
  edgesUnit: string;
  fallbackNotice: (resolvedLocale: string) => string;
  notesFallbackNotice: (defaultLocale: string) => string;
  sectionLoops: string;
  sectionNotes: string;
  sectionSources: string;
  sectionTags: string;
  releasePlatformsLabel: string;
  searchByChipTitle: (term: string) => string;
  legendNodes: string;
  legendEdges: string;
  nodeTypes: Record<LoopNodeType, string>;
  edgeTypes: Record<LoopEdgeType, string>;
  verification: Record<VerificationState, { label: string; desc: string }>;
  authorship: Record<AuthorshipType, { label: string; desc: string }>;
  catalogStatus: Record<VerificationState, Record<AuthorshipType, { label: string; desc: string }>>;
  verifiedByLabel: string;
  sectionProvenance: string;
  provenanceAuthorshipLabel: string;
  provenanceVerificationLabel: string;
  provenanceOpenSourcePr: string;
  sourceTypes: Record<SourceType, string>;
  noCoverBadge: string;
  cardStyleLabel: string;
  cardStyleClassic: string;
  cardStyleFoil: string;
  footerNote: string;
}
