import type { GameEntry } from './types';

export type DetailTocKind = 'core' | 'signature' | 'meta' | 'notes';
export type DetailTocGroup = 'loops' | 'notes';

export interface DetailTocItem {
  id: string;
  kind: DetailTocKind;
  label: string;
  group: DetailTocGroup;
}

export interface DetailTocLabels {
  core: string;
  signature: string;
  meta: string;
  notes: string;
}

export function buildDetailTocItems(
  game: Pick<GameEntry, 'loops' | 'notesHtml'>,
  labels: DetailTocLabels,
): DetailTocItem[] {
  const items: DetailTocItem[] = [
    {
      id: 'loop-core',
      kind: 'core',
      label: labels.core,
      group: 'loops',
    },
  ];

  if (game.loops.signature) {
    items.push({
      id: 'loop-signature',
      kind: 'signature',
      label: labels.signature,
      group: 'loops',
    });
  }

  if (game.loops.meta) {
    items.push({
      id: 'loop-meta',
      kind: 'meta',
      label: labels.meta,
      group: 'loops',
    });
  }

  if (game.notesHtml && game.notesHtml.trim().length > 0) {
    items.push({
      id: 'section-notes',
      kind: 'notes',
      label: labels.notes,
      group: 'notes',
    });
  }

  return items;
}

export function resolveActiveTocId(
  items: Pick<DetailTocItem, 'id'>[],
  sectionTops: Record<string, number>,
  thresholdPx: number,
  isAtBottom = false,
): string {
  if (items.length === 0) return '';
  if (isAtBottom) return items[items.length - 1].id;

  let activeId = items[0].id;
  for (const item of items) {
    const top = sectionTops[item.id];
    if (typeof top === 'number' && top <= thresholdPx) {
      activeId = item.id;
    }
  }
  return activeId;
}
