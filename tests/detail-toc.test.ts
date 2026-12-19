import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { loadGameById } from '../src/lib/games';
import {
  buildDetailTocItems,
  resolveActiveTocId,
  type DetailTocLabels,
} from '../src/lib/detail-toc';

const EN_LABELS: DetailTocLabels = {
  core: 'Core Loop',
  signature: 'Signature Loop',
  meta: 'Meta Loop',
  notes: 'Design Notes',
};

const ZH_LABELS: DetailTocLabels = {
  core: '核心循环',
  signature: '标志性循环',
  meta: '局外循环',
  notes: '深度拆解',
};

describe('detail page TOC builder & scroll-spy seam', () => {
  it('builds TOC items in Core -> Signature -> Meta -> Notes order for real games', () => {
    const repoGamesDir = path.resolve(process.cwd(), 'content', 'games');
    const mhw = loadGameById('monster-hunter-world', 'zh', repoGamesDir)!;
    const vs = loadGameById('vampire-survivors', 'en', repoGamesDir)!;

    expect(buildDetailTocItems(mhw, ZH_LABELS)).toEqual([
      { id: 'loop-core', kind: 'core', label: '核心循环', group: 'loops' },
      { id: 'loop-signature', kind: 'signature', label: '标志性循环', group: 'loops' },
      { id: 'loop-meta', kind: 'meta', label: '局外循环', group: 'loops' },
      { id: 'section-notes', kind: 'notes', label: '深度拆解', group: 'notes' },
    ]);

    expect(buildDetailTocItems(vs, EN_LABELS)).toEqual([
      { id: 'loop-core', kind: 'core', label: 'Core Loop', group: 'loops' },
      { id: 'loop-meta', kind: 'meta', label: 'Meta Loop', group: 'loops' },
      { id: 'section-notes', kind: 'notes', label: 'Design Notes', group: 'notes' },
    ]);
  });

  it('always includes Core Loop even when signature, meta, and notes are absent', () => {
    const minimalGame = {
      loops: {
        core: { title: 'Core', nodes: [], edges: [] },
        signature: null,
        meta: null,
      },
      notesHtml: null,
    };

    expect(buildDetailTocItems(minimalGame, ZH_LABELS)).toEqual([
      { id: 'loop-core', kind: 'core', label: '核心循环', group: 'loops' },
    ]);

    const coreAndSignatureOnly = {
      loops: {
        core: { title: 'Core', nodes: [], edges: [] },
        signature: { title: 'Sig', nodes: [], edges: [] },
        meta: null,
      },
      notesHtml: '   ',
    };

    expect(buildDetailTocItems(coreAndSignatureOnly, EN_LABELS)).toEqual([
      { id: 'loop-core', kind: 'core', label: 'Core Loop', group: 'loops' },
      { id: 'loop-signature', kind: 'signature', label: 'Signature Loop', group: 'loops' },
    ]);
  });

  it('resolves active TOC section from viewport-relative section tops and bottom boundary', () => {
    const items = [
      { id: 'loop-core', kind: 'core' as const, label: 'Core Loop', group: 'loops' as const },
      {
        id: 'loop-signature',
        kind: 'signature' as const,
        label: 'Signature Loop',
        group: 'loops' as const,
      },
      { id: 'loop-meta', kind: 'meta' as const, label: 'Meta Loop', group: 'loops' as const },
      { id: 'section-notes', kind: 'notes' as const, label: 'Design Notes', group: 'notes' as const },
    ];
    const threshold = 132;

    expect(resolveActiveTocId([], {}, threshold)).toBe('');

    // Page top: all sections are still below threshold -> default to first item
    expect(
      resolveActiveTocId(
        items,
        { 'loop-core': 240, 'loop-signature': 980, 'loop-meta': 1700, 'section-notes': 2400 },
        threshold,
      ),
    ).toBe('loop-core');

    // Scrolled into signature loop
    expect(
      resolveActiveTocId(
        items,
        { 'loop-core': -540, 'loop-signature': 120, 'loop-meta': 880, 'section-notes': 1600 },
        threshold,
      ),
    ).toBe('loop-signature');

    // Scrolled into notes section
    expect(
      resolveActiveTocId(
        items,
        { 'loop-core': -2100, 'loop-signature': -1350, 'loop-meta': -640, 'section-notes': 80 },
        threshold,
      ),
    ).toBe('section-notes');

    // Reached bottom of viewport even if last section top is still slightly below threshold
    expect(
      resolveActiveTocId(
        items,
        { 'loop-core': -1200, 'loop-signature': -500, 'loop-meta': -100, 'section-notes': 320 },
        threshold,
        true,
      ),
    ).toBe('section-notes');
  });
});
