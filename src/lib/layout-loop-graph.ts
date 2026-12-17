import dagre from '@dagrejs/dagre';
import { MarkerType, type Edge, type Node } from '@xyflow/react';
import { LOOP_NODE_DIMENSIONS } from './constants';
import type { LoopEdgeType, LoopNodeType, ResolvedLoop } from './types';

export type LoopLayoutMode = 'cyclic' | 'flow';

export interface NodeColorSpec {
  accent: string;
  bg: string;
  border: string;
  text: string;
  badgeBg: string;
}

export interface EdgeStyleSpec {
  stroke: string;
  strokeDasharray?: string;
  labelBg: string;
  labelText: string;
}

export const NODE_STYLE_MAP: Record<LoopNodeType, NodeColorSpec> = {
  action: {
    accent: 'var(--node-action-accent)',
    bg: 'var(--node-action-bg)',
    border: 'var(--node-action-border)',
    text: 'var(--node-action-text)',
    badgeBg: 'var(--node-action-badge)',
  },
  decision: {
    accent: 'var(--node-decision-accent)',
    bg: 'var(--node-decision-bg)',
    border: 'var(--node-decision-border)',
    text: 'var(--node-decision-text)',
    badgeBg: 'var(--node-decision-badge)',
  },
  challenge: {
    accent: 'var(--node-challenge-accent)',
    bg: 'var(--node-challenge-bg)',
    border: 'var(--node-challenge-border)',
    text: 'var(--node-challenge-text)',
    badgeBg: 'var(--node-challenge-badge)',
  },
  reward: {
    accent: 'var(--node-reward-accent)',
    bg: 'var(--node-reward-bg)',
    border: 'var(--node-reward-border)',
    text: 'var(--node-reward-text)',
    badgeBg: 'var(--node-reward-badge)',
  },
  progression: {
    accent: 'var(--node-progression-accent)',
    bg: 'var(--node-progression-bg)',
    border: 'var(--node-progression-border)',
    text: 'var(--node-progression-text)',
    badgeBg: 'var(--node-progression-badge)',
  },
  social: {
    accent: 'var(--node-social-accent)',
    bg: 'var(--node-social-bg)',
    border: 'var(--node-social-border)',
    text: 'var(--node-social-text)',
    badgeBg: 'var(--node-social-badge)',
  },
  trigger: {
    accent: 'var(--node-trigger-accent)',
    bg: 'var(--node-trigger-bg)',
    border: 'var(--node-trigger-border)',
    text: 'var(--node-trigger-text)',
    badgeBg: 'var(--node-trigger-badge)',
  },
};

export const EDGE_STYLE_MAP: Record<LoopEdgeType, EdgeStyleSpec> = {
  flow: {
    stroke: 'var(--edge-flow-stroke)',
    labelBg: 'var(--edge-flow-label-bg)',
    labelText: 'var(--edge-flow-label-text)',
  },
  feedback: {
    stroke: 'var(--edge-feedback-stroke)',
    strokeDasharray: '6 4',
    labelBg: 'var(--edge-feedback-label-bg)',
    labelText: 'var(--edge-feedback-label-text)',
  },
  risk: {
    stroke: 'var(--edge-risk-stroke)',
    strokeDasharray: '4 4',
    labelBg: 'var(--edge-risk-label-bg)',
    labelText: 'var(--edge-risk-label-text)',
  },
};

export interface Point {
  x: number;
  y: number;
}

export interface LabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LoopNodeData extends Record<string, unknown> {
  label: string;
  detail?: string;
  image?: string;
  nodeType: LoopNodeType;
  typeLabel?: string;
  stepIndex: number;
  inPrimaryCycle: boolean;
}

export interface LoopEdgeData extends Record<string, unknown> {
  edgeType: LoopEdgeType;
  inPrimaryCycle: boolean;
  controlPoint: Point;
  labelBox?: LabelBox;
}

export type LayoutNode = Node<LoopNodeData, 'loopNode'>;
export type LayoutEdge = Edge<LoopEdgeData>;

export interface OrbitalGeometry {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface LayoutOptions {
  mode?: LoopLayoutMode;
  direction?: 'LR' | 'TB';
  nodeWidth?: number;
  nodeHeight?: number;
}

export interface LayoutResult {
  mode: LoopLayoutMode;
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  width: number;
  height: number;
  primaryCycleIds: string[];
  orbit: OrbitalGeometry | null;
}

type HandleSide = 'top' | 'right' | 'bottom' | 'left';

interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const LABEL_MAX_WIDTH = 116;

function rectFromCenter(x: number, y: number, width: number, height: number, pad = 0): Rect {
  return {
    left: x - width / 2 - pad,
    right: x + width / 2 + pad,
    top: y - height / 2 - pad,
    bottom: y + height / 2 + pad,
  };
}

function overlapArea(a: Rect, b: Rect): number {
  const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return ox > 0 && oy > 0 ? ox * oy : 0;
}

function estimateLabelSize(text: string): { width: number; height: number } {
  let rawWidth = 0;
  for (const ch of text) {
    rawWidth += ch.charCodeAt(0) > 255 ? 11.5 : 6.8;
  }
  const innerMax = LABEL_MAX_WIDTH - 16;
  const lines = Math.max(1, Math.ceil(rawWidth / innerMax));
  const width = Math.min(LABEL_MAX_WIDTH, Math.max(44, Math.ceil(rawWidth) + 18));
  const height = lines * 15 + 10;
  return { width, height };
}

function getHandleAnchor(
  pos: Point,
  side: HandleSide,
  nodeWidth: number,
  nodeHeight: number,
): Point {
  switch (side) {
    case 'top':
      return { x: pos.x + nodeWidth / 2, y: pos.y };
    case 'right':
      return { x: pos.x + nodeWidth, y: pos.y + nodeHeight / 2 };
    case 'bottom':
      return { x: pos.x + nodeWidth / 2, y: pos.y + nodeHeight };
    case 'left':
      return { x: pos.x, y: pos.y + nodeHeight / 2 };
  }
}

function quadBezierPoint(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

function quadBezierNormal(p0: Point, p1: Point, p2: Point, t: number): Point {
  const tx = 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
  const ty = 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
  const len = Math.hypot(tx, ty) || 1;
  return { x: -ty / len, y: tx / len };
}

function pointToSegmentDist(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function computeControlPoint(
  p0: Point,
  p2: Point,
  orbit: OrbitalGeometry | null,
  inPrimaryCycle: boolean,
  mode: LoopLayoutMode,
  edgeIndex: number,
): Point {
  const mx = (p0.x + p2.x) / 2;
  const my = (p0.y + p2.y) / 2;
  const dx = p2.x - p0.x;
  const dy = p2.y - p0.y;
  const dist = Math.hypot(dx, dy) || 1;

  let nx = -dy / dist;
  let ny = dx / dist;

  if (mode === 'cyclic' && orbit) {
    const ox = mx - orbit.cx;
    const oy = my - orbit.cy;
    if (ox * nx + oy * ny < 0) {
      nx = -nx;
      ny = -ny;
    }

    let bulge = inPrimaryCycle ? Math.min(46, dist * 0.16) : Math.min(54, dist * 0.18);
    const hubDist = pointToSegmentDist({ x: orbit.cx, y: orbit.cy }, p0, p2);
    if (!inPrimaryCycle && hubDist < 120) {
      // Bow strongly outward so chord edges gracefully clear the center hub
      bulge = Math.min(155, Math.max(92, dist * 0.34));
    }
    return {
      x: Math.round(mx + nx * bulge),
      y: Math.round(my + ny * bulge),
    };
  }

  // Flow mode: keep forward edges crisp, arch backward return edges upward/downward
  const isBackward = dx < -40;
  const bulge = isBackward ? (edgeIndex % 2 === 0 ? -96 : 96) : Math.min(20, dist * 0.06);
  return {
    x: Math.round(mx + nx * bulge),
    y: Math.round(my + ny * bulge),
  };
}

function solveEdgeLabels(
  edges: LayoutEdge[],
  nodes: LayoutNode[],
  orbit: OrbitalGeometry | null,
  nodeWidth: number,
  nodeHeight: number,
): void {
  const obstacles: Rect[] = nodes.map((n) => ({
    left: n.position.x - 6,
    right: n.position.x + nodeWidth + 6,
    top: n.position.y - 6,
    bottom: n.position.y + nodeHeight + 6,
  }));

  if (orbit) {
    obstacles.push(rectFromCenter(orbit.cx, orbit.cy, 144, 58, 6));
  }

  const nodePosMap = new Map<string, Point>(nodes.map((n) => [n.id, n.position]));
  const placedLabels: Array<{ edge: LayoutEdge; box: LabelBox }> = [];

  const tCandidates = [0.5, 0.43, 0.57, 0.35, 0.65, 0.28, 0.72];
  const nCandidates = [0, 18, -18, 36, -36, 56, -56, 78, -78];

  for (const edge of edges) {
    const labelText = typeof edge.label === 'string' ? edge.label.trim() : '';
    if (!labelText || !edge.data) continue;

    const srcPos = nodePosMap.get(edge.source)!;
    const tgtPos = nodePosMap.get(edge.target)!;
    const srcSide = (edge.sourceHandle?.replace('source-', '') ?? 'right') as HandleSide;
    const tgtSide = (edge.targetHandle?.replace('target-', '') ?? 'left') as HandleSide;
    const p0 = getHandleAnchor(srcPos, srcSide, nodeWidth, nodeHeight);
    const p2 = getHandleAnchor(tgtPos, tgtSide, nodeWidth, nodeHeight);
    const p1 = edge.data.controlPoint;

    const size = estimateLabelSize(labelText);

    let bestPos: Point = quadBezierPoint(p0, p1, p2, 0.5);
    let bestScore = Number.POSITIVE_INFINITY;

    outer: for (const nOff of nCandidates) {
      for (const t of tCandidates) {
        const pt = quadBezierPoint(p0, p1, p2, t);
        const norm = quadBezierNormal(p0, p1, p2, t);
        const cx = pt.x + norm.x * nOff;
        const cy = pt.y + norm.y * nOff;
        const candRect = rectFromCenter(cx, cy, size.width, size.height, 4);

        let penalty = 0;
        for (const obs of obstacles) {
          penalty += overlapArea(candRect, obs) * 10;
        }
        for (const placed of placedLabels) {
          const pRect = rectFromCenter(
            placed.box.x,
            placed.box.y,
            placed.box.width,
            placed.box.height,
            4,
          );
          penalty += overlapArea(candRect, pRect) * 12;
        }

        const driftCost = Math.abs(t - 0.5) * 40 + Math.abs(nOff) * 0.4;
        const total = penalty + driftCost;

        if (penalty === 0) {
          bestPos = { x: cx, y: cy };
          bestScore = total;
          break outer;
        }
        if (total < bestScore) {
          bestScore = total;
          bestPos = { x: cx, y: cy };
        }
      }
    }

    const labelBox: LabelBox = {
      x: Math.round(bestPos.x),
      y: Math.round(bestPos.y),
      width: size.width,
      height: size.height,
    };
    edge.data.labelBox = labelBox;
    placedLabels.push({ edge, box: labelBox });
  }

  // Final deterministic repulsion pass in case a tight cluster still has slight touch
  for (let pass = 0; pass < 40; pass++) {
    let moved = false;

    for (let i = 0; i < placedLabels.length; i++) {
      const a = placedLabels[i].box;

      // Repel against fixed obstacles (nodes + center hub)
      for (const obs of obstacles) {
        const aRect = rectFromCenter(a.x, a.y, a.width, a.height, 3);
        if (overlapArea(aRect, obs) <= 0) continue;
        moved = true;
        const obsCx = (obs.left + obs.right) / 2;
        const obsCy = (obs.top + obs.bottom) / 2;
        const ox = Math.min(aRect.right, obs.right) - Math.max(aRect.left, obs.left);
        const oy = Math.min(aRect.bottom, obs.bottom) - Math.max(aRect.top, obs.top);
        if (ox < oy) {
          a.x = Math.round(a.x + (a.x >= obsCx ? 1 : -1) * (ox + 4));
        } else {
          a.y = Math.round(a.y + (a.y >= obsCy ? 1 : -1) * (oy + 4));
        }
      }

      // Repel against sibling edge labels
      for (let j = i + 1; j < placedLabels.length; j++) {
        const b = placedLabels[j].box;
        const aRect = rectFromCenter(a.x, a.y, a.width, a.height, 3);
        const bRect = rectFromCenter(b.x, b.y, b.width, b.height, 3);
        if (overlapArea(aRect, bRect) <= 0) continue;
        moved = true;
        const ox = Math.min(aRect.right, bRect.right) - Math.max(aRect.left, bRect.left);
        const oy = Math.min(aRect.bottom, bRect.bottom) - Math.max(aRect.top, bRect.top);
        if (ox < oy) {
          const shift = Math.ceil((ox + 4) / 2);
          const sign = a.x <= b.x ? -1 : 1;
          a.x += sign * shift;
          b.x -= sign * shift;
        } else {
          const shift = Math.ceil((oy + 4) / 2);
          const sign = a.y <= b.y ? -1 : 1;
          a.y += sign * shift;
          b.y -= sign * shift;
        }
      }
    }

    if (!moved) break;
  }
}

/**
 * Finds the longest simple directed cycle in the loop, preferring cycles
 * whose canonical starting node appears earliest in `loop.nodes`.
 */
function findPrimaryCycle(loop: ResolvedLoop): string[] {
  const orderMap = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  loop.nodes.forEach((node, idx) => {
    orderMap.set(node.id, idx);
    adjacency.set(node.id, []);
  });

  for (const edge of loop.edges) {
    if (edge.source !== edge.target) {
      adjacency.get(edge.source)?.push(edge.target);
    }
  }

  let bestCycle: string[] = [];

  for (const startNode of loop.nodes) {
    const startIdx = orderMap.get(startNode.id)!;
    const visited = new Set<string>([startNode.id]);
    const path: string[] = [startNode.id];

    const dfs = (current: string) => {
      for (const next of adjacency.get(current) ?? []) {
        if (next === startNode.id && path.length >= 2) {
          if (path.length > bestCycle.length) {
            bestCycle = [...path];
          }
          continue;
        }
        const nextIdx = orderMap.get(next);
        if (nextIdx === undefined || nextIdx <= startIdx || visited.has(next)) {
          continue;
        }
        visited.add(next);
        path.push(next);
        dfs(next);
        path.pop();
        visited.delete(next);
      }
    };

    dfs(startNode.id);
  }

  return bestCycle;
}

function pickFourWayHandles(
  sourceCenter: Point,
  targetCenter: Point,
  isTwoNodeReturn: boolean,
  isTwoNodeForward: boolean,
): { sourceHandle: `source-${HandleSide}`; targetHandle: `target-${HandleSide}` } {
  if (isTwoNodeForward) {
    return { sourceHandle: 'source-top', targetHandle: 'target-top' };
  }
  if (isTwoNodeReturn) {
    return { sourceHandle: 'source-bottom', targetHandle: 'target-bottom' };
  }

  const dx = targetCenter.x - sourceCenter.x;
  const dy = targetCenter.y - sourceCenter.y;

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceHandle: 'source-right', targetHandle: 'target-left' }
      : { sourceHandle: 'source-left', targetHandle: 'target-right' };
  }
  return dy >= 0
    ? { sourceHandle: 'source-bottom', targetHandle: 'target-top' }
    : { sourceHandle: 'source-top', targetHandle: 'target-bottom' };
}

function resolveBranchCollisions(
  centers: Map<string, Point>,
  lockedIds: Set<string>,
  orbitCenter: Point,
  nodeWidth: number,
  nodeHeight: number,
): void {
  const minDx = nodeWidth + 52;
  const minDy = nodeHeight + 44;
  const ids = [...centers.keys()];

  for (let pass = 0; pass < 40; pass++) {
    let moved = false;
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const idA = ids[i];
        const idB = ids[j];
        const a = centers.get(idA)!;
        const b = centers.get(idB)!;

        const overlapX = minDx - Math.abs(a.x - b.x);
        const overlapY = minDy - Math.abs(a.y - b.y);
        if (overlapX <= 0 || overlapY <= 0) continue;

        moved = true;
        const aLocked = lockedIds.has(idA);
        const bLocked = lockedIds.has(idB);

        const pushOutward = (moving: Point): Point => {
          const ox = moving.x - orbitCenter.x || 1;
          const oy = moving.y - orbitCenter.y || 0.3;
          const len = Math.hypot(ox, oy) || 1;
          return { x: (ox / len) * 28, y: (oy / len) * 22 };
        };

        const pushDir = (moving: Point, fixed: Point): Point => {
          // After initial axis-aligned passes, push radially outward to break ring-pocket deadlocks
          if (pass >= 16) {
            return pushOutward(moving);
          }
          const vx = moving.x - fixed.x;
          const vy = moving.y - fixed.y;
          if (Math.hypot(vx, vy) < 1) {
            const ox = moving.x - orbitCenter.x || 1;
            const oy = moving.y - orbitCenter.y || 0.3;
            const len = Math.hypot(ox, oy);
            return { x: (ox / len) * overlapX, y: (oy / len) * overlapY };
          }
          if (overlapX < overlapY) {
            return { x: (vx >= 0 ? 1 : -1) * (overlapX + 6), y: 0 };
          }
          return { x: 0, y: (vy >= 0 ? 1 : -1) * (overlapY + 6) };
        };

        if (aLocked && !bLocked) {
          const delta = pushDir(b, a);
          b.x += delta.x;
          b.y += delta.y;
        } else if (!aLocked && bLocked) {
          const delta = pushDir(a, b);
          a.x += delta.x;
          a.y += delta.y;
        } else {
          const delta = pushDir(b, a);
          b.x += delta.x * 0.55;
          b.y += delta.y * 0.55;
          a.x -= delta.x * 0.45;
          a.y -= delta.y * 0.45;
        }
      }
    }
    if (!moved) break;
  }
}

function buildCyclicLayout(
  loop: ResolvedLoop,
  nodeWidth: number,
  nodeHeight: number,
): LayoutResult {
  const detectedCycle = findPrimaryCycle(loop);
  const ringIds = detectedCycle.length >= 2 ? detectedCycle : loop.nodes.map((n) => n.id);
  const ringSet = new Set(ringIds);
  const k = ringIds.length;

  const rx = k <= 2 ? 240 : k === 3 ? 265 : k === 4 ? 305 : 335 + Math.max(0, k - 5) * 44;
  const ry = k <= 2 ? 124 : k === 3 ? 168 : k === 4 ? 182 : 200 + Math.max(0, k - 5) * 28;
  const origin: Point = { x: 0, y: 0 };

  const startAngle =
    k === 2
      ? Math.PI
      : k === 3
        ? -Math.PI / 2
        : k === 4
          ? (-3 * Math.PI) / 4
          : -Math.PI * (0.5 + 1 / k);

  const centers = new Map<string, Point>();
  ringIds.forEach((id, idx) => {
    const angle = startAngle + (idx * 2 * Math.PI) / k;
    centers.set(id, {
      x: origin.x + rx * Math.cos(angle),
      y: origin.y + ry * Math.sin(angle),
    });
  });

  const neighbors = new Map<string, { incoming: string[]; outgoing: string[] }>();
  for (const node of loop.nodes) {
    neighbors.set(node.id, { incoming: [], outgoing: [] });
  }
  for (const edge of loop.edges) {
    neighbors.get(edge.source)?.outgoing.push(edge.target);
    neighbors.get(edge.target)?.incoming.push(edge.source);
  }

  // Fan multiple branch nodes cleanly around distinct outer angles to reduce edge crossings
  const branchNodes = loop.nodes.filter((n) => !ringSet.has(n.id));
  branchNodes.forEach((branch, branchIdx) => {
    const info = neighbors.get(branch.id)!;
    const connectedIds = [...new Set([...info.incoming, ...info.outgoing])];
    const placedNeighbors = connectedIds
      .map((id) => ({ id, pos: centers.get(id) }))
      .filter((item): item is { id: string; pos: Point } => Boolean(item.pos));

    let anchorX = 0;
    let anchorY = 0;
    if (placedNeighbors.length > 0) {
      for (const item of placedNeighbors) {
        anchorX += item.pos.x;
        anchorY += item.pos.y;
      }
      anchorX /= placedNeighbors.length;
      anchorY /= placedNeighbors.length;
    }

    let baseAngle: number;
    if (Math.hypot(anchorX - origin.x, anchorY - origin.y) < 40) {
      const refPos =
        (info.incoming[0] && centers.get(info.incoming[0])) ||
        placedNeighbors[0]?.pos || { x: rx, y: 0 };
      baseAngle = Math.atan2(refPos.y - origin.y, refPos.x - origin.x) + 0.55;
      anchorX = refPos.x;
      anchorY = refPos.y;
    } else {
      baseAngle = Math.atan2(anchorY - origin.y, anchorX - origin.x);
    }

    const fanSpread = branchNodes.length > 1
      ? (branchIdx - (branchNodes.length - 1) / 2) * 0.72
      : 0;
    const angle = baseAngle + fanSpread;
    const outerRx = rx + nodeWidth * 0.85 + 72;
    const outerRy = ry + nodeHeight * 0.95 + 62;
    const wingPushX = nodeWidth * 0.95 + 78;
    const wingPushY = nodeHeight * 1.2 + 74;

    const fromAnchorX = anchorX + Math.cos(angle) * wingPushX;
    const fromAnchorY = anchorY + Math.sin(angle) * wingPushY;
    const fromOrbitX = origin.x + Math.cos(angle) * outerRx;
    const fromOrbitY = origin.y + Math.sin(angle) * outerRy;

    // Pick whichever candidate sits further outside the primary orbit so chord-spanning branches never trap inside
    const anchorDist = Math.hypot(fromAnchorX - origin.x, fromAnchorY - origin.y);
    const orbitDist = Math.hypot(fromOrbitX - origin.x, fromOrbitY - origin.y);

    centers.set(branch.id, {
      x: orbitDist >= anchorDist ? fromOrbitX : fromAnchorX,
      y: orbitDist >= anchorDist ? fromOrbitY : fromAnchorY,
    });
  });

  resolveBranchCollisions(centers, ringSet, origin, nodeWidth, nodeHeight);

  const margin = 64;
  let minX = origin.x - rx;
  let minY = origin.y - ry;
  let maxX = origin.x + rx;
  let maxY = origin.y + ry;

  for (const pos of centers.values()) {
    minX = Math.min(minX, pos.x - nodeWidth / 2);
    minY = Math.min(minY, pos.y - nodeHeight / 2);
    maxX = Math.max(maxX, pos.x + nodeWidth / 2);
    maxY = Math.max(maxY, pos.y + nodeHeight / 2);
  }

  const shiftX = margin - minX;
  const shiftY = margin - minY;

  const shiftedCenters = new Map<string, Point>();
  for (const [id, pos] of centers.entries()) {
    shiftedCenters.set(id, {
      x: Math.round(pos.x + shiftX),
      y: Math.round(pos.y + shiftY),
    });
  }

  const orbit: OrbitalGeometry = {
    cx: Math.round(origin.x + shiftX),
    cy: Math.round(origin.y + shiftY),
    rx,
    ry,
  };

  const primaryEdgeKeys = new Set<string>();
  if (detectedCycle.length >= 2) {
    for (let i = 0; i < detectedCycle.length; i++) {
      const src = detectedCycle[i];
      const tgt = detectedCycle[(i + 1) % detectedCycle.length];
      primaryEdgeKeys.add(`${src}->${tgt}`);
    }
  }

  const nodes: LayoutNode[] = loop.nodes.map((node, idx) => {
    const center = shiftedCenters.get(node.id)!;
    return {
      id: node.id,
      type: 'loopNode',
      position: {
        x: Math.round(center.x - nodeWidth / 2),
        y: Math.round(center.y - nodeHeight / 2),
      },
      data: {
        label: node.label,
        detail: node.detail,
        image: node.image,
        nodeType: node.type,
        stepIndex: idx + 1,
        inPrimaryCycle: ringSet.has(node.id),
      },
    };
  });

  const nodePosMap = new Map<string, Point>(nodes.map((n) => [n.id, n.position]));

  const edges: LayoutEdge[] = loop.edges.map((edge, idx) => {
    const styleSpec = EDGE_STYLE_MAP[edge.type];
    const sourceCenter = shiftedCenters.get(edge.source)!;
    const targetCenter = shiftedCenters.get(edge.target)!;
    const inPrimaryCycle = primaryEdgeKeys.has(`${edge.source}->${edge.target}`);
    const isTwoNodeForward = k === 2 && edge.source === ringIds[0] && edge.target === ringIds[1];
    const isTwoNodeReturn = k === 2 && edge.source === ringIds[1] && edge.target === ringIds[0];

    const handles = pickFourWayHandles(
      sourceCenter,
      targetCenter,
      isTwoNodeReturn,
      isTwoNodeForward,
    );

    const p0 = getHandleAnchor(
      nodePosMap.get(edge.source)!,
      handles.sourceHandle.replace('source-', '') as HandleSide,
      nodeWidth,
      nodeHeight,
    );
    const p2 = getHandleAnchor(
      nodePosMap.get(edge.target)!,
      handles.targetHandle.replace('target-', '') as HandleSide,
      nodeWidth,
      nodeHeight,
    );
    const controlPoint = computeControlPoint(p0, p2, orbit, inPrimaryCycle, 'cyclic', idx);

    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: handles.sourceHandle,
      targetHandle: handles.targetHandle,
      type: 'loopEdge',
      label: edge.label,
      animated: inPrimaryCycle || edge.type === 'feedback',
      className: `loop-edge loop-edge--${edge.type}${inPrimaryCycle ? ' loop-edge--primary' : ''}`,
      data: {
        edgeType: edge.type,
        inPrimaryCycle,
        controlPoint,
      },
      style: {
        stroke: styleSpec.stroke,
        strokeWidth: inPrimaryCycle ? 2.1 : 1.75,
        ...(styleSpec.strokeDasharray ? { strokeDasharray: styleSpec.strokeDasharray } : {}),
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 14,
        height: 14,
        color: styleSpec.stroke,
      },
    };
  });

  solveEdgeLabels(edges, nodes, orbit, nodeWidth, nodeHeight);

  return {
    mode: 'cyclic',
    nodes,
    edges,
    width: Math.ceil(maxX - minX + margin * 2),
    height: Math.ceil(maxY - minY + margin * 2),
    primaryCycleIds: detectedCycle,
    orbit,
  };
}

function buildFlowLayout(
  loop: ResolvedLoop,
  direction: 'LR' | 'TB',
  nodeWidth: number,
  nodeHeight: number,
): LayoutResult {
  const detectedCycle = findPrimaryCycle(loop);
  const ringSet = new Set(detectedCycle);
  const graph = new dagre.graphlib.Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({
    rankdir: direction,
    nodesep: 68,
    ranksep: 108,
    edgesep: 36,
    marginx: 32,
    marginy: 32,
  });

  for (const node of loop.nodes) {
    graph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
  }
  for (const edge of loop.edges) {
    graph.setEdge(edge.source, edge.target);
  }

  dagre.layout(graph);

  const centers = new Map<string, Point>();
  const nodes: LayoutNode[] = loop.nodes.map((node, idx) => {
    const pos = graph.node(node.id);
    centers.set(node.id, { x: pos.x, y: pos.y });
    return {
      id: node.id,
      type: 'loopNode',
      position: {
        x: Math.round(pos.x - nodeWidth / 2),
        y: Math.round(pos.y - nodeHeight / 2),
      },
      data: {
        label: node.label,
        detail: node.detail,
        image: node.image,
        nodeType: node.type,
        stepIndex: idx + 1,
        inPrimaryCycle: ringSet.has(node.id),
      },
    };
  });

  const nodePosMap = new Map<string, Point>(nodes.map((n) => [n.id, n.position]));

  const edges: LayoutEdge[] = loop.edges.map((edge, idx) => {
    const styleSpec = EDGE_STYLE_MAP[edge.type];
    const sourceCenter = centers.get(edge.source)!;
    const targetCenter = centers.get(edge.target)!;
    const handles = pickFourWayHandles(sourceCenter, targetCenter, false, false);

    const p0 = getHandleAnchor(
      nodePosMap.get(edge.source)!,
      handles.sourceHandle.replace('source-', '') as HandleSide,
      nodeWidth,
      nodeHeight,
    );
    const p2 = getHandleAnchor(
      nodePosMap.get(edge.target)!,
      handles.targetHandle.replace('target-', '') as HandleSide,
      nodeWidth,
      nodeHeight,
    );
    const controlPoint = computeControlPoint(p0, p2, null, false, 'flow', idx);

    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: handles.sourceHandle,
      targetHandle: handles.targetHandle,
      type: 'loopEdge',
      label: edge.label,
      animated: false,
      data: {
        edgeType: edge.type,
        inPrimaryCycle: false,
        controlPoint,
      },
      style: {
        stroke: styleSpec.stroke,
        strokeWidth: 1.75,
        ...(styleSpec.strokeDasharray ? { strokeDasharray: styleSpec.strokeDasharray } : {}),
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 14,
        height: 14,
        color: styleSpec.stroke,
      },
    };
  });

  solveEdgeLabels(edges, nodes, null, nodeWidth, nodeHeight);

  const graphMeta = graph.graph();
  return {
    mode: 'flow',
    nodes,
    edges,
    width: Math.ceil(graphMeta.width ?? nodeWidth * 2),
    height: Math.ceil(graphMeta.height ?? nodeHeight * 2),
    primaryCycleIds: detectedCycle,
    orbit: null,
  };
}

export function layoutLoopGraph(
  loop: ResolvedLoop,
  options?: LayoutOptions,
): LayoutResult;
export function layoutLoopGraph(
  loop: null,
  options?: LayoutOptions,
): null;
export function layoutLoopGraph(
  loop: ResolvedLoop | null,
  options?: LayoutOptions,
): LayoutResult | null;
export function layoutLoopGraph(
  loop: ResolvedLoop | null,
  options: LayoutOptions = {},
): LayoutResult | null {
  if (!loop) return null;
  const mode = options.mode ?? 'cyclic';
  const direction = options.direction ?? 'LR';
  const nodeWidth = options.nodeWidth ?? LOOP_NODE_DIMENSIONS.width;
  const nodeHeight = options.nodeHeight ?? LOOP_NODE_DIMENSIONS.height;

  if (mode === 'flow') {
    return buildFlowLayout(loop, direction, nodeWidth, nodeHeight);
  }
  return buildCyclicLayout(loop, nodeWidth, nodeHeight);
}
