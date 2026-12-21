export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

export interface TouchPointLike {
  clientX: number;
  clientY: number;
}

export interface RectOrigin {
  left: number;
  top: number;
}

export interface TouchPairMetrics {
  midX: number;
  midY: number;
  dist: number;
}

export interface ZoomBounds {
  minZoom: number;
  maxZoom: number;
}

export function computeTouchPairMetrics(
  p1: TouchPointLike,
  p2: TouchPointLike,
  origin: RectOrigin,
): TouchPairMetrics {
  const x1 = p1.clientX - origin.left;
  const y1 = p1.clientY - origin.top;
  const x2 = p2.clientX - origin.left;
  const y2 = p2.clientY - origin.top;
  const dx = x2 - x1;
  const dy = y2 - y1;
  return {
    midX: (x1 + x2) / 2,
    midY: (y1 + y2) / 2,
    dist: Math.hypot(dx, dy),
  };
}

export function computePinchPanViewport(
  viewport: ViewportState,
  prev: TouchPairMetrics,
  next: TouchPairMetrics,
  bounds: ZoomBounds,
): ViewportState {
  if (
    !Number.isFinite(prev.dist) ||
    !Number.isFinite(next.dist) ||
    prev.dist <= 0 ||
    next.dist <= 0 ||
    !Number.isFinite(viewport.zoom) ||
    viewport.zoom <= 0
  ) {
    return viewport;
  }

  const rawZoom = viewport.zoom * (next.dist / prev.dist);
  const nextZoom = Math.min(bounds.maxZoom, Math.max(bounds.minZoom, rawZoom));

  const worldX = (prev.midX - viewport.x) / viewport.zoom;
  const worldY = (prev.midY - viewport.y) / viewport.zoom;

  return {
    x: next.midX - worldX * nextZoom,
    y: next.midY - worldY * nextZoom,
    zoom: nextZoom,
  };
}
