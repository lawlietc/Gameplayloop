import DevStyleTuner, { type TunerControl } from '../DevStyleTuner';

const px = (v: number) => `${v}px`;
const scale = (v: number) => (v / 100).toFixed(2).replace(/0$/, '').replace(/\.$/, '');

function readCurrentCardWidth() {
  const el = document.querySelector('.holo-card-grid .poster-card');
  if (el) {
    const w = el.getBoundingClientRect().width;
    if (w > 0) return Math.round(w);
  }
  return 208;
}

const CONTROLS: TunerControl[] = [
  {
    kind: 'range',
    id: 'pad-top',
    section: '封面间距 (px)',
    label: '上',
    cssVar: '--holo-art-pad-top',
    min: 0,
    max: 80,
    step: 1,
    defaultValue: 30,
    cssValue: px,
  },
  {
    kind: 'range',
    id: 'pad-right',
    label: '右',
    cssVar: '--holo-art-pad-right',
    min: 0,
    max: 80,
    step: 1,
    defaultValue: 16,
    cssValue: px,
  },
  {
    kind: 'range',
    id: 'pad-bottom',
    label: '下',
    cssVar: '--holo-art-pad-bottom',
    min: 0,
    max: 80,
    step: 1,
    defaultValue: 10,
    cssValue: px,
  },
  {
    kind: 'range',
    id: 'pad-left',
    label: '左',
    cssVar: '--holo-art-pad-left',
    min: 0,
    max: 80,
    step: 1,
    defaultValue: 16,
    cssValue: px,
  },
  {
    kind: 'range',
    id: 'art-scale',
    label: '大小',
    cssVar: '--holo-art-scale',
    min: 50,
    max: 100,
    step: 1,
    defaultValue: 100,
    cssValue: (v) => `${v / 100}`,
    format: (v) => `${v}%`,
  },
  {
    kind: 'range',
    id: 'hover-scale',
    label: '悬停',
    cssVar: '--holo-hover-scale',
    min: 100,
    max: 130,
    step: 1,
    defaultValue: 122,
    cssValue: (v) => `${v / 100}`,
    format: (v) => (v / 100).toFixed(2),
  },
  {
    kind: 'range',
    id: 'card-w',
    section: '卡片尺寸',
    label: '宽度',
    cssVar: '--holo-card-w',
    min: 120,
    max: 420,
    step: 1,
    defaultValue: 208,
    getInitial: readCurrentCardWidth,
    unsetUntilDirty: true,
    cssValue: px,
  },
  {
    kind: 'range',
    id: 'stage-h',
    label: '高度',
    cssVar: '--holo-stage-h',
    min: 0,
    max: 600,
    step: 2,
    defaultValue: 0,
    cssValue: (v) => (v > 0 ? `${v}px` : null),
    format: (v) => (v === 0 ? '自动' : String(v)),
  },
  {
    kind: 'select',
    id: 'tier-pos',
    section: '循环条位置',
    label: '位置',
    dataAttribute: 'holoTierPos',
    defaultValue: 'top-center',
    options: [
      { value: 'top-center', label: '顶部居中' },
      { value: 'top-left', label: '顶部靠左' },
      { value: 'top-right', label: '顶部靠右' },
      { value: 'bottom-center', label: '底部居中' },
      { value: 'bottom-left', label: '底部靠左' },
      { value: 'bottom-right', label: '底部靠右' },
    ],
  },
  {
    kind: 'range',
    id: 'tier-top',
    label: '上间距',
    cssVar: '--holo-tier-top',
    min: 0,
    max: 40,
    step: 1,
    defaultValue: 7,
    cssValue: px,
    disabledWhen: (values) => String(values['tier-pos'] ?? '').startsWith('bottom'),
  },
];

export default function HoloCardTuner() {
  return (
    <DevStyleTuner
      storageKey="gameloop-holo-tuner-v3"
      title="金卡调试面板"
      controls={CONTROLS}
      note="重置恢复宽度自适应 5 列；高度为自动时按封面宽度撑开"
    />
  );
}
