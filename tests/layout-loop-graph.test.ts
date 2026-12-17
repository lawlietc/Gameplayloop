import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { listGameIds, loadGameById } from '../src/lib/games';
import {
  layoutLoopGraph,
  NODE_STYLE_MAP,
  EDGE_STYLE_MAP,
  type LayoutResult,
} from '../src/lib/layout-loop-graph';
import { LOOP_NODE_DIMENSIONS } from '../src/lib/constants';
import { NODE_TYPES, EDGE_TYPES, type ResolvedLoop } from '../src/lib/types';

function assertNoOverlaps(layout: LayoutResult) {
  const { width, height } = LOOP_NODE_DIMENSIONS;
  for (let i = 0; i < layout.nodes.length; i++) {
    for (let j = i + 1; j < layout.nodes.length; j++) {
      const a = layout.nodes[i].position;
      const b = layout.nodes[j].position;
      const overlapsX = Math.abs(a.x - b.x) < width;
      const overlapsY = Math.abs(a.y - b.y) < height;
      expect(
        overlapsX && overlapsY,
        `Nodes ${layout.nodes[i].id} and ${layout.nodes[j].id} overlap`,
      ).toBe(false);
    }
  }
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function boxesOverlap(a: Box, b: Box): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function assertNoEdgeLabelOverlaps(layout: LayoutResult, contextName: string) {
  const { width: nodeW, height: nodeH } = LOOP_NODE_DIMENSIONS;
  const nodeBoxes: Array<{ id: string; box: Box }> = layout.nodes.map((n) => ({
    id: n.id,
    box: {
      left: n.position.x,
      right: n.position.x + nodeW,
      top: n.position.y,
      bottom: n.position.y + nodeH,
    },
  }));

  const hubBox: Box | null = layout.orbit
    ? {
        left: layout.orbit.cx - 68,
        right: layout.orbit.cx + 68,
        top: layout.orbit.cy - 26,
        bottom: layout.orbit.cy + 26,
      }
    : null;

  const labelBoxes: Array<{ id: string; box: Box }> = [];
  for (const edge of layout.edges) {
    if (!edge.label) continue;
    expect(edge.data?.labelBox, `${contextName}: edge ${edge.id} missing labelBox`).toBeDefined();
    expect(edge.data?.controlPoint, `${contextName}: edge ${edge.id} missing controlPoint`).toBeDefined();
    const lb = edge.data!.labelBox!;
    const box: Box = {
      left: lb.x - lb.width / 2,
      right: lb.x + lb.width / 2,
      top: lb.y - lb.height / 2,
      bottom: lb.y + lb.height / 2,
    };

    for (const n of nodeBoxes) {
      expect(
        boxesOverlap(box, n.box),
        `${contextName}: edge label "${edge.id}" overlaps node "${n.id}"`,
      ).toBe(false);
    }
    if (hubBox) {
      expect(
        boxesOverlap(box, hubBox),
        `${contextName}: edge label "${edge.id}" overlaps center orbital hub`,
      ).toBe(false);
    }
    labelBoxes.push({ id: edge.id, box });
  }

  for (let i = 0; i < labelBoxes.length; i++) {
    for (let j = i + 1; j < labelBoxes.length; j++) {
      expect(
        boxesOverlap(labelBoxes[i].box, labelBoxes[j].box),
        `${contextName}: edge labels "${labelBoxes[i].id}" and "${labelBoxes[j].id}" overlap`,
      ).toBe(false);
    }
  }
}

describe('layoutLoopGraph seam', () => {
  it('defines distinct semantic styles for all 7 node types and 3 edge types', () => {
    for (const type of NODE_TYPES) {
      expect(NODE_STYLE_MAP[type]).toBeDefined();
      expect(NODE_STYLE_MAP[type].accent).toBeTruthy();
      expect(NODE_STYLE_MAP[type].bg).toBeTruthy();
      expect(NODE_STYLE_MAP[type].border).toBeTruthy();
      expect(NODE_STYLE_MAP[type].text).toBeTruthy();
    }
    for (const edgeType of EDGE_TYPES) {
      expect(EDGE_STYLE_MAP[edgeType]).toBeDefined();
      expect(EDGE_STYLE_MAP[edgeType].stroke).toBeTruthy();
    }
  });

  it('defaults to cyclic mode with primary cycle orbit, 4-way handles, and zero overlaps for Vampire Survivors', () => {
    const repoGamesDir = path.resolve(process.cwd(), 'content', 'games');
    const game = loadGameById('vampire-survivors', 'zh', repoGamesDir)!;

    const first = layoutLoopGraph(game.loops.core);
    const second = layoutLoopGraph(game.loops.core);

    expect(first.mode).toBe('cyclic');
    expect(first.nodes).toHaveLength(game.loops.core.nodes.length);
    expect(first.edges).toHaveLength(game.loops.core.edges.length);
    expect(first.nodes.map((n) => n.position)).toEqual(second.nodes.map((n) => n.position));
    expect(first.primaryCycleIds.length).toBeGreaterThanOrEqual(4);
    expect(first.orbit).not.toBeNull();
    expect(first.orbit!.rx).toBeGreaterThan(150);
    expect(first.orbit!.ry).toBeGreaterThan(100);

    // Cyclic layout must span 2D (not flattened onto a single horizontal line)
    const ys = first.nodes.map((n) => n.position.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(150);

    // Every edge must assign explicit 4-way handles
    const validSource = new Set(['source-top', 'source-right', 'source-bottom', 'source-left']);
    const validTarget = new Set(['target-top', 'target-right', 'target-bottom', 'target-left']);
    for (const edge of first.edges) {
      expect(validSource.has(edge.sourceHandle ?? '')).toBe(true);
      expect(validTarget.has(edge.targetHandle ?? '')).toBe(true);
    }

    assertNoOverlaps(first);
    assertNoOverlaps(layoutLoopGraph(game.loops.meta!));
  });

  it('lays out Pokemon Yellow core and meta loops (including branch wings & social nodes) without overlaps', () => {
    const repoGamesDir = path.resolve(process.cwd(), 'content', 'games');
    const game = loadGameById('pokemon-yellow', 'en', repoGamesDir)!;

    const coreLayout = layoutLoopGraph(game.loops.core);
    const riskEdge = coreLayout.edges.find((e) => e.data?.edgeType === 'risk');
    expect(riskEdge).toBeDefined();
    expect(riskEdge?.style?.stroke).toBe(EDGE_STYLE_MAP.risk.stroke);
    assertNoOverlaps(coreLayout);

    const metaLayout = layoutLoopGraph(game.loops.meta!);
    const socialNode = metaLayout.nodes.find((n) => n.data.nodeType === 'social');
    expect(socialNode).toBeDefined();
    expect(socialNode?.data.label).toContain('Link Cable');
    assertNoOverlaps(metaLayout);
  });

  it('supports flow (Dagre) mode with deterministic non-overlapping layout', () => {
    const repoGamesDir = path.resolve(process.cwd(), 'content', 'games');
    const game = loadGameById('vampire-survivors', 'zh', repoGamesDir)!;

    const flowLayout = layoutLoopGraph(game.loops.core, { mode: 'flow' });
    expect(flowLayout.mode).toBe('flow');
    expect(flowLayout.orbit).toBeNull();
    expect(flowLayout.nodes).toHaveLength(game.loops.core.nodes.length);
    assertNoOverlaps(flowLayout);
  });

  it('handles acyclic graphs gracefully in cyclic mode and returns null for null meta loop', () => {
    expect(layoutLoopGraph(null)).toBeNull();

    const linearLoop: ResolvedLoop = {
      title: 'Linear Progression',
      nodes: [
        { id: 'a', type: 'trigger', label: 'Start' },
        { id: 'b', type: 'action', label: 'Play' },
        { id: 'c', type: 'reward', label: 'Finish' },
      ],
      edges: [
        { id: 'ab', source: 'a', target: 'b', type: 'flow', label: 'begin' },
        { id: 'bc', source: 'b', target: 'c', type: 'flow', label: 'clear' },
      ],
    };

    const result = layoutLoopGraph(linearLoop, { mode: 'cyclic' });
    expect(result.nodes).toHaveLength(3);
    assertNoOverlaps(result);
    assertNoEdgeLabelOverlaps(result, 'linear-cyclic');
  });

  it('places chord-spanning parallel branch wings cleanly outside a 5-node primary ring without overlaps', () => {
    const parallelBranchLoop: ResolvedLoop = {
      title: '5-Node Ring + Parallel Branch',
      nodes: [
        { id: 'n1', type: 'action', label: 'Step 1' },
        { id: 'n2', type: 'decision', label: 'Step 2' },
        { id: 'n3', type: 'challenge', label: 'Parallel A' },
        { id: 'n4', type: 'reward', label: 'Parallel B' },
        { id: 'n5', type: 'progression', label: 'Step 5' },
        { id: 'n6', type: 'decision', label: 'Step 6' },
      ],
      edges: [
        { id: 'e1', source: 'n1', target: 'n2', type: 'flow', label: 'Enter' },
        { id: 'e2', source: 'n2', target: 'n3', type: 'risk', label: 'Branch A' },
        { id: 'e3', source: 'n2', target: 'n4', type: 'flow', label: 'Branch B' },
        { id: 'e4', source: 'n3', target: 'n5', type: 'feedback', label: 'Merge A' },
        { id: 'e5', source: 'n4', target: 'n5', type: 'feedback', label: 'Merge B' },
        { id: 'e6', source: 'n5', target: 'n6', type: 'feedback', label: 'Advance' },
        { id: 'e7', source: 'n6', target: 'n1', type: 'flow', label: 'Loop back' },
      ],
    };

    const result = layoutLoopGraph(parallelBranchLoop, { mode: 'cyclic' });
    assertNoOverlaps(result);
    assertNoEdgeLabelOverlaps(result, 'parallel-branch-5-ring');
  });

  it('guarantees zero edge-label overlaps with other labels, nodes, and orbital hub across all repository games', () => {
    const repoGamesDir = path.resolve(process.cwd(), 'content', 'games');
    const gameIds = listGameIds(repoGamesDir);
    expect(gameIds.length).toBeGreaterThanOrEqual(2);

    for (const gameId of gameIds) {
      for (const locale of ['zh', 'en'] as const) {
        const game = loadGameById(gameId, locale, repoGamesDir)!;
        for (const mode of ['cyclic', 'flow'] as const) {
          const coreLayout = layoutLoopGraph(game.loops.core, { mode });
          assertNoOverlaps(coreLayout);
          assertNoEdgeLabelOverlaps(coreLayout, `${gameId}/${locale}/core/${mode}`);

          if (game.loops.signature) {
            const sigLayout = layoutLoopGraph(game.loops.signature, { mode });
            assertNoOverlaps(sigLayout);
            assertNoEdgeLabelOverlaps(sigLayout, `${gameId}/${locale}/signature/${mode}`);
          }

          if (game.loops.meta) {
            const metaLayout = layoutLoopGraph(game.loops.meta, { mode });
            assertNoOverlaps(metaLayout);
            assertNoEdgeLabelOverlaps(metaLayout, `${gameId}/${locale}/meta/${mode}`);
          }
        }
      }
    }
  });
});
