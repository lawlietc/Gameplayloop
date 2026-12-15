import type {
  LoopEdgeType,
  LoopNodeType,
  SourceType,
  VerificationState,
} from '../lib/types';

export interface UiDictionary {
  siteName: string;
  tagline: string;
  navCatalog: string;
  navBadge: string;
  heroEyebrow: string;
  heroTitle: string;
  switchLocaleLabel: string;
  themeDarkLabel: string;
  themeLightLabel: string;
  themeToggleAria: string;
  viewLoopLabel: string;
  viewFlowLabel: string;
  coreLoopBadge: string;
  metaLoopBadge: string;
  backToCatalog: string;
  searchPlaceholder: string;
  filterAll: string;
  filterGenre: string;
  filterPlatform: string;
  filterMonetization: string;
  resetFilters: string;
  resultsCountTemplate: string;
  emptyStateTitle: string;
  emptyStateDesc: string;
  updatedLabel: string;
  playDemo: string;
  hasMetaLoop: string;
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
  legendNodes: string;
  legendEdges: string;
  nodeTypes: Record<LoopNodeType, string>;
  edgeTypes: Record<LoopEdgeType, string>;
  verification: Record<VerificationState, { label: string; desc: string }>;
  sourceTypes: Record<SourceType, string>;
  noCoverBadge: string;
  footerNote: string;
}

export const zh: UiDictionary = {
  siteName: 'GameplayLoops',
  tagline: '面向游戏策划与产品经理的结构化游戏玩法循环拆解知识库',
  navCatalog: '游戏目录',
  navBadge: 'SYS',
  heroEyebrow: 'GAME SYSTEMS // CORE & META LOOP ARCHIVE',
  heroTitle: '游戏循环蓝图库',
  switchLocaleLabel: 'EN',
  themeDarkLabel: '暗色',
  themeLightLabel: '亮色',
  themeToggleAria: '切换暗色/亮色主题',
  viewLoopLabel: '环形循环',
  viewFlowLabel: '流程图',
  coreLoopBadge: 'CORE LOOP',
  metaLoopBadge: 'META LOOP',
  backToCatalog: '返回目录',
  searchPlaceholder: '搜索中英文游戏名、机制或标签…',
  filterAll: '全部',
  filterGenre: '品类',
  filterPlatform: '平台',
  filterMonetization: '变现模式',
  resetFilters: '重置筛选',
  resultsCountTemplate: '显示 {shown} / {total} 款游戏',
  emptyStateTitle: '没有匹配的游戏',
  emptyStateDesc: '尝试放宽筛选条件或更换搜索关键词。',
  updatedLabel: '更新于',
  playDemo: '试玩 / 官方页面',
  hasMetaLoop: '含局外循环',
  coreOnly: '仅核心循环',
  noMetaShort: '无局外环',
  nodesUnit: '节点',
  edgesUnit: '连线',
  fallbackNotice: (resolved) =>
    `当前游戏的中文译文尚未补充，暂时展示默认语言（${resolved.toUpperCase()}）内容。`,
  notesFallbackNotice: (def) =>
    `中文深度拆解笔记尚未补充，以下暂展示默认语言（${def.toUpperCase()}）版本。`,
  sectionLoops: '游戏循环结构',
  sectionNotes: '深度机制拆解',
  sectionSources: '参考来源',
  sectionTags: '机制标签',
  legendNodes: '节点类型',
  legendEdges: '连线语义',
  nodeTypes: {
    action: '核心行为',
    decision: '策略抉择',
    challenge: '挑战 / 风险门',
    reward: '产出 / 反馈',
    progression: '投入 / 成长',
    social: '社交杠杆',
    trigger: '触发 / 回流',
  },
  edgeTypes: {
    flow: '常规流转',
    feedback: '正反馈反哺',
    risk: '风险 / 概率分支',
  },
  verification: {
    'ai-draft': {
      label: 'AI 初稿 · 待核验',
      desc: '基于公开资料整理，欢迎实机核验与修订',
    },
    community: {
      label: '社区共建',
      desc: '经社区贡献者补充并通过初审',
    },
    verified: {
      label: '已核验',
      desc: '经核心维护者实机核验定稿',
    },
  },
  sourceTypes: {
    playtest: '实机试玩',
    wiki: 'Wiki 资料',
    video: '视频分析',
    article: '深度文章',
    repo: '开源代码',
  },
  noCoverBadge: 'LOOP STUDY',
  footerNote: 'Git-as-CMS 开源游戏玩法循环拆解知识库 · Scheme 2B 多语言架构',
};
