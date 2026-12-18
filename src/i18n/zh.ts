import type { UiDictionary } from './types';

export type { UiDictionary } from './types';

export const zh: UiDictionary = {
  siteName: 'GamePlay Loop',
  tagline: '结构化的游戏玩法循环拆解',
  navCatalog: '游戏目录',
  heroEyebrow: 'GAME SYSTEMS // CORE & META LOOP ARCHIVE',
  heroTitle: '游戏循环数据库',
  switchLocaleLabel: 'EN',
  themeDarkLabel: '暗色',
  themeLightLabel: '亮色',
  themeToggleAria: '切换暗色/亮色主题',
  viewLoopLabel: '环形循环',
  viewFlowLabel: '流程图',
  coreLoopBadge: 'CORE LOOP',
  signatureLoopBadge: '标志性循环',
  metaLoopBadge: 'META LOOP',
  zoomFromLabel: (nodeLabel) => `展开自核心循环：${nodeLabel}`,
  jumpToSignature: '展开标志性循环',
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
  hasSignatureAndMeta: '核心 · 标志 · 局外',
  hasSignatureOnly: '核心 + 标志',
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
  releasePlatformsLabel: '发售平台',
  searchByChipTitle: (term) => `在游戏库中搜索“${term}”`,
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
    unverified: {
      label: '待核验',
      desc: '待人工实机核验确认',
    },
    verified: {
      label: '已核验',
      desc: '经人工对照实机玩法核验',
    },
  },
  authorship: {
    ai: {
      label: 'AI 整理',
      desc: '由 AI 基于公开资料梳理并结构化',
    },
    'human-ai': {
      label: '人机协作',
      desc: '由人工与 AI 共同撰写并打磨',
    },
    human: {
      label: '人工撰写',
      desc: '完全由人工撰写，未经 AI 起草',
    },
  },
  catalogStatus: {
    unverified: {
      ai: {
        label: 'AI 初稿',
        desc: '由 AI 基于公开资料起草，待人工实机核验',
      },
      'human-ai': {
        label: 'AI 初稿',
        desc: '由人工与 AI 协作撰写，待人工实机核验',
      },
      human: {
        label: '待核验',
        desc: '人工撰写初稿，待人工实机核验',
      },
    },
    verified: {
      ai: {
        label: '已核验',
        desc: '由 AI 整理起草，并经人工对照实机玩法核验',
      },
      'human-ai': {
        label: '已核验',
        desc: '由人工与 AI 协作撰写，并经人工对照实机玩法核验',
      },
      human: {
        label: '已核验',
        desc: '由人工撰写并对照实机玩法核验',
      },
    },
  },
  verifiedByLabel: '核验',
  sectionProvenance: '来源与核验记录',
  provenanceAuthorshipLabel: '创作来源',
  provenanceVerificationLabel: '核验状态',
  provenanceOpenSourcePr: '通过 GitHub PR 提交核验修订',
  sourceTypes: {
    official: '官方资料',
    playtest: '实机试玩',
    wiki: 'Wiki 资料',
    video: '视频分析',
    article: '深度文章',
    community: '社区评价',
    repo: '开源代码',
  },
  noCoverBadge: 'LOOP STUDY',
  footerNote: 'GamePlay Loop · 代码 AGPL-3.0 / 内容 CC BY-NC-SA 4.0（商用需授权）',
};
