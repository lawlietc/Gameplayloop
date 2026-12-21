import { describe, it, expect } from 'vitest';
import {
  computePinchPanViewport,
  computeTouchPairMetrics,
  type ViewportState,
} from '../src/lib/loop-viewport';

describe('loop graph two-finger pinch & pan viewport seam', () => {
  it('computes container-local midpoint and distance for a touch pair', () => {
    const metrics = computeTouchPairMetrics(
      { clientX: 110, clientY: 220 },
      { clientX: 170, clientY: 300 },
      { left: 10, top: 20 },
    );

    expect(metrics.midX).toBe(130);
    expect(metrics.midY).toBe(240);
    expect(metrics.dist).toBeCloseTo(100, 6);
  });

  it('pans viewport accurately when two fingers drag without changing distance', () => {
    const start: ViewportState = { x: 40, y: -20, zoom: 1.2 };
    const next = computePinchPanViewport(
      start,
      { midX: 200, midY: 150, dist: 120 },
      { midX: 245, midY: 120, dist: 120 },
      { minZoom: 0.4, maxZoom: 1.5 },
    );

    expect(next.zoom).toBeCloseTo(1.2, 6);
    expect(next.x).toBeCloseTo(85, 6);
    expect(next.y).toBeCloseTo(-50, 6);
  });

  it('zooms smoothly around the two-finger midpoint while keeping the focal world point pinned', () => {
    const start: ViewportState = { x: 50, y: 30, zoom: 0.8 };
    const midX = 210;
    const midY = 150;
    const worldXBefore = (midX - start.x) / start.zoom;
    const worldYBefore = (midY - start.y) / start.zoom;

    const next = computePinchPanViewport(
      start,
      { midX, midY, dist: 100 },
      { midX, midY, dist: 150 },
      { minZoom: 0.4, maxZoom: 1.5 },
    );

    expect(next.zoom).toBeCloseTo(1.2, 6);
    expect(worldXBefore * next.zoom + next.x).toBeCloseTo(midX, 6);
    expect(worldYBefore * next.zoom + next.y).toBeCloseTo(midY, 6);
  });

  it('combines simultaneous pinch zoom and two-finger drag accurately', () => {
    const start: ViewportState = { x: 20, y: 10, zoom: 1.0 };
    const prev = { midX: 120, midY: 110, dist: 80 };
    const curr = { midX: 160, midY: 140, dist: 100 };

    const worldXBefore = (prev.midX - start.x) / start.zoom;
    const worldYBefore = (prev.midY - start.y) / start.zoom;

    const next = computePinchPanViewport(start, prev, curr, {
      minZoom: 0.4,
      maxZoom: 1.5,
    });

    expect(next.zoom).toBeCloseTo(1.25, 6);
    expect(worldXBefore * next.zoom + next.x).toBeCloseTo(curr.midX, 6);
    expect(worldYBefore * next.zoom + next.y).toBeCloseTo(curr.midY, 6);
  });

  it('clamps zoom to [minZoom, maxZoom] and handles degenerate touch distances safely', () => {
    const start: ViewportState = { x: 10, y: 20, zoom: 1.4 };
    const clampedMax = computePinchPanViewport(
      start,
      { midX: 100, midY: 100, dist: 100 },
      { midX: 100, midY: 100, dist: 200 },
      { minZoom: 0.4, maxZoom: 1.5 },
    );
    expect(clampedMax.zoom).toBe(1.5);

    const clampedMin = computePinchPanViewport(
      start,
      { midX: 100, midY: 100, dist: 100 },
      { midX: 100, midY: 100, dist: 10 },
      { minZoom: 0.4, maxZoom: 1.5 },
    );
    expect(clampedMin.zoom).toBe(0.4);

    const degenerate = computePinchPanViewport(
      start,
      { midX: 100, midY: 100, dist: 0 },
      { midX: 120, midY: 120, dist: 50 },
      { minZoom: 0.4, maxZoom: 1.5 },
    );
    expect(degenerate).toEqual(start);
  });
});
