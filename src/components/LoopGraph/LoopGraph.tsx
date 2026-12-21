import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  ControlButton,
  Controls,
  EdgeLabelRenderer,
  Handle,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type EdgeProps,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { LOOP_NODE_DIMENSIONS } from '../../lib/constants';
import {
  computePinchPanViewport,
  computeTouchPairMetrics,
  type TouchPairMetrics,
} from '../../lib/loop-viewport';
import type { LoopEdgeType, LoopNodeType, ResolvedLoop } from '../../lib/types';
import {
  EDGE_STYLE_MAP,
  NODE_STYLE_MAP,
  layoutLoopGraph,
  type LayoutEdge,
  type LayoutNode,
  type LoopLayoutMode,
} from '../../lib/layout-loop-graph';
import NodeRoleIcon from './NodeRoleIcon';

interface LoopGraphProps {
  loop: ResolvedLoop;
  hubBadge: string;
  nodeTypeLabels: Record<LoopNodeType, string>;
  edgeTypeLabels: Record<LoopEdgeType, string>;
  legendNodesLabel: string;
  legendEdgesLabel: string;
  viewLoopLabel: string;
  viewFlowLabel: string;
  canvasDragEnableLabel: string;
  canvasDragDisableLabel: string;
  canvasDragEnabledToastLabel: string;
  canvasDragDisabledToastLabel: string;
  canvasResetViewLabel: string;
}

const MIN_ZOOM = 0.4;
const MAX_ZOOM = 1.5;

interface OrbitHubData extends Record<string, unknown> {
  rx: number;
  ry: number;
  hubBadge: string;
  cycleCount: number;
}

type OrbitHubNode = Node<OrbitHubData, 'orbitHub'>;
type CanvasNode = LayoutNode | OrbitHubNode;

interface EdgeHoverContextValue {
  hoveredEdgeId: string | null;
  setHoveredEdgeId: (id: string | null) => void;
}

const EdgeHoverContext = createContext<EdgeHoverContextValue>({
  hoveredEdgeId: null,
  setHoveredEdgeId: () => {},
});

const hiddenPinStyle = {
  width: 6,
  height: 6,
  opacity: 0,
  border: 'none',
  background: 'transparent',
  pointerEvents: 'none' as const,
};

function LoopNodeCard({ data }: NodeProps<LayoutNode>) {
  const palette = NODE_STYLE_MAP[data.nodeType];
  const stepText = String(data.stepIndex).padStart(2, '0');

  return (
    <div
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.border,
        color: palette.text,
        width: LOOP_NODE_DIMENSIONS.width,
        minHeight: LOOP_NODE_DIMENSIONS.height,
        borderLeftWidth: 3,
        borderLeftColor: palette.accent,
      }}
      className="relative flex flex-col justify-between rounded-lg border px-3.5 py-2.5 text-left backdrop-blur-sm transition-colors"
    >
      <Handle id="target-top" type="target" position={Position.Top} style={hiddenPinStyle} />
      <Handle id="source-top" type="source" position={Position.Top} style={hiddenPinStyle} />
      <Handle id="target-right" type="target" position={Position.Right} style={hiddenPinStyle} />
      <Handle id="source-right" type="source" position={Position.Right} style={hiddenPinStyle} />
      <Handle id="target-bottom" type="target" position={Position.Bottom} style={hiddenPinStyle} />
      <Handle id="source-bottom" type="source" position={Position.Bottom} style={hiddenPinStyle} />
      <Handle id="target-left" type="target" position={Position.Left} style={hiddenPinStyle} />
      <Handle id="source-left" type="source" position={Position.Left} style={hiddenPinStyle} />

      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span
          style={{ backgroundColor: palette.badgeBg, color: palette.text }}
          className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider"
        >
          <NodeRoleIcon type={data.nodeType} size={11} />
          {data.typeLabel ?? data.nodeType}
        </span>
        <span
          className="font-mono text-[10px] font-medium"
          style={{ color: 'var(--text-muted)' }}
        >
          {stepText}
        </span>
      </div>

      <div
        className="text-[13px] font-semibold leading-snug"
        style={{ color: 'var(--text-primary)' }}
      >
        {data.label}
      </div>
    </div>
  );
}

function OrbitHubBackdrop({ data }: NodeProps<OrbitHubNode>) {
  const pad = 28;
  const svgWidth = data.rx * 2 + pad * 2;
  const svgHeight = data.ry * 2 + pad * 2;
  const cx = svgWidth / 2;
  const cy = svgHeight / 2;

  return (
    <div
      style={{
        width: svgWidth,
        height: svgHeight,
        pointerEvents: 'none',
      }}
      className="relative flex items-center justify-center select-none"
    >
      <svg
        width={svgWidth}
        height={svgHeight}
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        fill="none"
        className="absolute inset-0"
        aria-hidden="true"
      >
        <ellipse
          cx={cx}
          cy={cy}
          rx={data.rx}
          ry={data.ry}
          stroke="var(--orbit-ring)"
          strokeWidth="1.25"
          strokeDasharray="6 6"
        />
        <circle
          cx={cx}
          cy={cy}
          r={64}
          stroke="var(--orbit-ring-inner)"
          strokeWidth="1"
          strokeDasharray="3 5"
          className="orbit-ring-spin"
        />
        <path
          d={`M ${cx - 78} ${cy} H ${cx - 68} M ${cx + 68} ${cy} H ${cx + 78} M ${cx} ${cy - 78} V ${cy - 68} M ${cx} ${cy + 68} V ${cy + 78}`}
          stroke="var(--orbit-ring)"
          strokeWidth="1.25"
        />
      </svg>

      <div
        className="relative z-10 flex flex-col items-center justify-center rounded-full border px-3.5 py-1.5 text-center backdrop-blur-sm"
        style={{
          backgroundColor: 'var(--hub-bg)',
          borderColor: 'var(--orbit-ring)',
        }}
      >
        <div className="flex items-center gap-1.5">
          <svg
            width="11"
            height="11"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            style={{ color: 'var(--accent-primary)' }}
          >
            <path
              d="M12.5 5.2A5.5 5.5 0 1 0 13.4 9"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M10.2 5.2H12.8V2.6"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span
            className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: 'var(--accent-primary)' }}
          >
            {data.hubBadge}
          </span>
        </div>
        {data.cycleCount >= 2 && (
          <span
            className="mt-0.5 font-mono text-[9px]"
            style={{ color: 'var(--text-muted)' }}
          >
            {data.cycleCount}-STEP CYCLE
          </span>
        )}
      </div>
    </div>
  );
}

function CustomLoopEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  label,
  style,
  markerEnd,
  data,
}: EdgeProps<LayoutEdge>) {
  const { hoveredEdgeId, setHoveredEdgeId } = useContext(EdgeHoverContext);
  const edgeType = data?.edgeType ?? 'flow';
  const styleSpec = EDGE_STYLE_MAP[edgeType];

  const cp = data?.controlPoint ?? {
    x: (sourceX + targetX) / 2,
    y: (sourceY + targetY) / 2,
  };
  const labelPos = data?.labelBox ?? {
    x: 0.25 * sourceX + 0.5 * cp.x + 0.25 * targetX,
    y: 0.25 * sourceY + 0.5 * cp.y + 0.25 * targetY,
  };

  const isHovered = hoveredEdgeId === id;
  const isDimmed = hoveredEdgeId !== null && !isHovered;

  const pathD = `M ${sourceX} ${sourceY} Q ${cp.x} ${cp.y} ${targetX} ${targetY}`;

  return (
    <>
      <BaseEdge
        id={id}
        path={pathD}
        markerEnd={markerEnd}
        interactionWidth={22}
        style={{
          ...style,
          strokeWidth: isHovered ? 2.8 : style?.strokeWidth ?? 1.8,
          opacity: isDimmed ? 0.28 : 1,
          transition: 'opacity 160ms ease, stroke-width 160ms ease',
        }}
      />
      {label && (
        <EdgeLabelRenderer>
          <div
            onMouseEnter={() => setHoveredEdgeId(id)}
            onMouseLeave={() => setHoveredEdgeId(null)}
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelPos.x}px, ${labelPos.y}px)`,
              maxWidth: 116,
              backgroundColor: styleSpec.labelBg,
              color: styleSpec.labelText,
              borderColor: isHovered ? styleSpec.stroke : 'var(--border-subtle)',
              opacity: isDimmed ? 0.3 : 1,
              zIndex: isHovered ? 60 : 20,
              pointerEvents: 'all',
            }}
            className="nodrag nopan cursor-default rounded-md border px-2 py-0.5 text-center text-[10.5px] font-medium leading-[1.35] transition-all duration-150"
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const nodeTypes = {
  loopNode: LoopNodeCard,
  orbitHub: OrbitHubBackdrop,
};

const edgeTypes = {
  loopEdge: CustomLoopEdge,
};

function LoopGraphCanvas({
  loop,
  hubBadge,
  nodeTypeLabels,
  edgeTypeLabels,
  legendNodesLabel,
  legendEdgesLabel,
  viewLoopLabel,
  viewFlowLabel,
  canvasDragEnableLabel,
  canvasDragDisableLabel,
  canvasDragEnabledToastLabel,
  canvasDragDisabledToastLabel,
  canvasResetViewLabel,
}: LoopGraphProps) {
  const [mode, setMode] = useState<LoopLayoutMode>('cyclic');
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [canvasDragEnabled, setCanvasDragEnabled] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const { fitView, getViewport, setViewport } = useReactFlow();

  function showToast(message: string) {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(message);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 1800);
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function handleToggleCanvasDrag() {
    const next = !canvasDragEnabled;
    setCanvasDragEnabled(next);
    showToast(next ? canvasDragEnabledToastLabel : canvasDragDisabledToastLabel);
  }

  function handleResetView() {
    fitView({ padding: 0.14, duration: 240 });
    if (canvasDragEnabled) {
      setCanvasDragEnabled(false);
      showToast(canvasDragDisabledToastLabel);
    }
  }

  const { nodes, edges, usedNodeTypes, usedEdgeTypes, canvasHeight } = useMemo(() => {
    const layout = layoutLoopGraph(loop, { mode, direction: 'LR' });
    const enrichedNodes: CanvasNode[] = layout.nodes.map((node) => ({
      ...node,
      zIndex: 10,
      data: {
        ...node.data,
        typeLabel: nodeTypeLabels[node.data.nodeType],
      },
    }));

    if (layout.mode === 'cyclic' && layout.orbit) {
      const pad = 28;
      const hubNode: OrbitHubNode = {
        id: '__orbit-hub__',
        type: 'orbitHub',
        position: {
          x: Math.round(layout.orbit.cx - layout.orbit.rx - pad),
          y: Math.round(layout.orbit.cy - layout.orbit.ry - pad),
        },
        selectable: false,
        draggable: false,
        focusable: false,
        zIndex: -1,
        style: { pointerEvents: 'none' },
        data: {
          rx: layout.orbit.rx,
          ry: layout.orbit.ry,
          hubBadge,
          cycleCount: layout.primaryCycleIds.length,
        },
      };
      enrichedNodes.unshift(hubNode);
    }

    const nodeTypesSet = new Set<LoopNodeType>(loop.nodes.map((n) => n.type));
    const edgeTypesSet = new Set<LoopEdgeType>(loop.edges.map((e) => e.type));

    const preferredHeight =
      mode === 'cyclic'
        ? Math.min(500, Math.max(400, layout.height * 0.72))
        : Math.min(390, Math.max(280, layout.height + 64));

    return {
      nodes: enrichedNodes,
      edges: layout.edges,
      usedNodeTypes: [...nodeTypesSet],
      usedEdgeTypes: [...edgeTypesSet],
      canvasHeight: Math.round(preferredHeight),
    };
  }, [loop, mode, nodeTypeLabels, hubBadge]);

  useEffect(() => {
    setHoveredEdgeId(null);
    setCanvasDragEnabled(false);
    const timer = window.setTimeout(() => {
      fitView({ padding: 0.14, duration: 240 });
    }, 30);
    return () => window.clearTimeout(timer);
  }, [mode, fitView]);

  // Default touch drag OFF: 1-finger swipes scroll page natively; 2-finger pinch simultaneously zooms & pans canvas.
  // Desktop mouse wheel always scrolls page (preventScrolling={false}) while left-click drags canvas freely.
  useEffect(() => {
    const wrapper = canvasWrapperRef.current;
    if (!wrapper || canvasDragEnabled) return;

    let prevPair: TouchPairMetrics | null = null;
    let wasPinching = false;

    function isInteractiveControlTarget(target: EventTarget | null): boolean {
      return (
        target instanceof Element &&
        Boolean(target.closest('.react-flow__controls, .react-flow__panel, button, a'))
      );
    }

    function handleTouchStart(event: TouchEvent) {
      if (isInteractiveControlTarget(event.target)) return;

      if (event.touches.length === 2) {
        event.stopPropagation();
        event.preventDefault();
        const rect = wrapper!.getBoundingClientRect();
        prevPair = computeTouchPairMetrics(event.touches[0], event.touches[1], rect);
        wasPinching = true;
        return;
      }

      if (event.touches.length === 1) {
        event.stopPropagation();
        if (wasPinching) {
          event.preventDefault();
        }
      }
    }

    function handleTouchMove(event: TouchEvent) {
      if (isInteractiveControlTarget(event.target)) return;

      if (event.touches.length === 2) {
        event.stopPropagation();
        event.preventDefault();
        const rect = wrapper!.getBoundingClientRect();
        const nextPair = computeTouchPairMetrics(event.touches[0], event.touches[1], rect);
        if (prevPair) {
          const nextViewport = computePinchPanViewport(getViewport(), prevPair, nextPair, {
            minZoom: MIN_ZOOM,
            maxZoom: MAX_ZOOM,
          });
          setViewport(nextViewport);
        }
        prevPair = nextPair;
        wasPinching = true;
        return;
      }

      if (event.touches.length === 1) {
        event.stopPropagation();
        if (wasPinching) {
          event.preventDefault();
        }
      }
    }

    function handleTouchEnd(event: TouchEvent) {
      if (event.touches.length < 2) {
        prevPair = null;
      }
      if (event.touches.length === 0) {
        wasPinching = false;
      }
    }

    wrapper.addEventListener('touchstart', handleTouchStart, { capture: true, passive: false });
    wrapper.addEventListener('touchmove', handleTouchMove, { capture: true, passive: false });
    wrapper.addEventListener('touchend', handleTouchEnd, { capture: true, passive: true });
    wrapper.addEventListener('touchcancel', handleTouchEnd, { capture: true, passive: true });

    return () => {
      wrapper.removeEventListener('touchstart', handleTouchStart, { capture: true });
      wrapper.removeEventListener('touchmove', handleTouchMove, { capture: true });
      wrapper.removeEventListener('touchend', handleTouchEnd, { capture: true });
      wrapper.removeEventListener('touchcancel', handleTouchEnd, { capture: true });
    };
  }, [canvasDragEnabled, getViewport, setViewport]);

  const hoverContextValue = useMemo(
    () => ({ hoveredEdgeId, setHoveredEdgeId }),
    [hoveredEdgeId],
  );

  return (
    <EdgeHoverContext.Provider value={hoverContextValue}>
      <div
        className="hud-frame overflow-hidden rounded-xl border"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2.5 border-b px-4 py-2.5 text-xs sm:px-5"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-subtle)',
          }}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="font-mono text-[10px] uppercase tracking-widest"
              style={{ color: 'var(--text-muted)' }}
            >
              {legendNodesLabel}
            </span>
            {usedNodeTypes.map((type) => {
              const spec = NODE_STYLE_MAP[type];
              return (
                <span
                  key={type}
                  style={{
                    backgroundColor: spec.bg,
                    borderColor: spec.border,
                    color: spec.text,
                  }}
                  className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium"
                >
                  <NodeRoleIcon type={type} size={11} />
                  {nodeTypeLabels[type]}
                </span>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="font-mono text-[10px] uppercase tracking-widest"
                style={{ color: 'var(--text-muted)' }}
              >
                {legendEdgesLabel}
              </span>
              {usedEdgeTypes.map((edgeType) => {
                const spec = EDGE_STYLE_MAP[edgeType];
                return (
                  <span
                    key={edgeType}
                    className="inline-flex items-center gap-1.5 text-[11px]"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <svg width="18" height="8" viewBox="0 0 18 8" aria-hidden="true">
                      <line
                        x1="0"
                        y1="4"
                        x2="16"
                        y2="4"
                        stroke={spec.stroke}
                        strokeWidth="1.75"
                        strokeDasharray={spec.strokeDasharray}
                      />
                    </svg>
                    {edgeTypeLabels[edgeType]}
                  </span>
                );
              })}
            </div>

            <div
              className="inline-flex rounded-md border p-0.5 font-mono text-[11px]"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-canvas)',
              }}
              role="group"
            >
              <button
                type="button"
                onClick={() => setMode('cyclic')}
                className="cursor-pointer rounded px-2.5 py-0.5 transition-colors"
                style={
                  mode === 'cyclic'
                    ? {
                        backgroundColor: 'var(--accent-primary-soft)',
                        color: 'var(--accent-primary)',
                      }
                    : { color: 'var(--text-muted)' }
                }
              >
                {viewLoopLabel}
              </button>
              <button
                type="button"
                onClick={() => setMode('flow')}
                className="cursor-pointer rounded px-2.5 py-0.5 transition-colors"
                style={
                  mode === 'flow'
                    ? {
                        backgroundColor: 'var(--accent-primary-soft)',
                        color: 'var(--accent-primary)',
                      }
                    : { color: 'var(--text-muted)' }
                }
              >
                {viewFlowLabel}
              </button>
            </div>
          </div>
        </div>

        <div
          ref={canvasWrapperRef}
          style={{ height: canvasHeight, backgroundColor: 'var(--bg-canvas)' }}
          className={`w-full ${canvasDragEnabled ? 'loop-graph-drag-on' : 'loop-graph-drag-off'}`}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onEdgeMouseEnter={(_, edge) => setHoveredEdgeId(edge.id)}
            onEdgeMouseLeave={() => setHoveredEdgeId(null)}
            fitView
            fitViewOptions={{ padding: 0.14 }}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            preventScrolling={false}
            zoomOnScroll={false}
            panOnDrag={true}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            proOptions={{ hideAttribution: true }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1.2}
              color="var(--grid-dot)"
            />
            <Controls showInteractive={false} showFitView={false}>
              <ControlButton
                onClick={handleResetView}
                aria-label={canvasResetViewLabel}
                title={canvasResetViewLabel}
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ fill: 'none' }}>
                  <circle cx="12" cy="12" r="6.5" stroke="currentColor" strokeWidth="1.8" />
                  <circle cx="12" cy="12" r="1.75" fill="currentColor" style={{ fill: 'currentColor' }} />
                  <path
                    d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </ControlButton>
              <ControlButton
                onClick={handleToggleCanvasDrag}
                aria-label={canvasDragEnabled ? canvasDragDisableLabel : canvasDragEnableLabel}
                title={canvasDragEnabled ? canvasDragDisableLabel : canvasDragEnableLabel}
                aria-pressed={canvasDragEnabled}
                className={canvasDragEnabled ? 'loop-drag-active-btn' : undefined}
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ fill: 'none' }}>
                  <path
                    d="M18 11V6a2 2 0 0 0-4 0v4M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </ControlButton>
            </Controls>
            {toastMessage && (
              <Panel position="bottom-center" className="pointer-events-none">
                <div
                  role="status"
                  aria-live="polite"
                  className="loop-graph-toast inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-medium backdrop-blur-md"
                  style={{
                    borderColor: canvasDragEnabled ? 'var(--border-hud)' : 'var(--border-strong)',
                    backgroundColor: 'var(--floating-bg)',
                    color: canvasDragEnabled ? 'var(--accent-primary)' : 'var(--text-primary)',
                    boxShadow: '0 8px 20px rgba(0, 0, 0, 0.24)',
                  }}
                >
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: canvasDragEnabled
                        ? 'var(--accent-primary)'
                        : 'var(--text-muted)',
                    }}
                  />
                  {toastMessage}
                </div>
              </Panel>
            )}
          </ReactFlow>
        </div>
      </div>
    </EdgeHoverContext.Provider>
  );
}

export default function LoopGraph(props: LoopGraphProps) {
  return (
    <ReactFlowProvider>
      <LoopGraphCanvas {...props} />
    </ReactFlowProvider>
  );
}
