import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  Crosshair,
  Film,
  Grid2X2,
  Maximize2,
  MousePointer,
  Move,
  RotateCw,
  Scaling,
  Sparkles,
  Sun,
} from 'lucide-react';
import type {
  EditorTool,
  LayerMask,
  LayerType,
  Mesh2DTopology,
  MotionLayer,
  MotionProject,
  SelectionMode,
} from '../engine/types';
import {
  DEFAULT_LAYER_MASK,
  computeMaskClipPath,
  evaluateCameraState,
  evaluateWorldLayerTransform,
} from '../engine/interpolation';
import {
  applyBevel2D,
  applyExtrude2D,
  applyInsetFace2D,
  applyKnifeCut2D,
  applyLoopCut2D,
  computeMeshClipPath,
  createCircleMesh2D,
  createDefaultMesh2D,
  createStarMesh2D,
  getInsetPolygonVertices,
  getLayerMesh2D,
  getMeshEdges2D,
  getMeshFaces2D,
  moveMeshElements2D,
  rotateMeshElements2D,
  scaleMeshElements2D,
  type EditableMesh3D,
} from '../engine/meshTopology';
import { evaluate2DModifiers } from '../engine/modifiers';
import { getIconSvg } from '../engine/presets';
import { exportProjectToHtml } from '../engine/htmlExporter';
import {
  StudioPerspectiveStage3D,
  type ViewportProjection,
  type ViewportShading,
} from './StudioPerspectiveStage3D';

interface StageViewportProps {
  project: MotionProject;
  currentTime: number;
  isPlaying: boolean;
  selectedLayerId: string | null;
  maskEditMode: boolean;
  selectionMode: SelectionMode;
  activeTool: EditorTool;
  selectedSubIds2D: string[];
  bevelSegments: number;
  cameraPreviewEnabled: boolean;
  meshes3DByLayerId: Record<string, EditableMesh3D>;
  selectedSubIndex3D: number;
  projection: ViewportProjection;
  shading: ViewportShading;
  viewportZoom: number;
  onChangeProjection: (p: ViewportProjection) => void;
  onChangeShading: (s: ViewportShading) => void;
  onChangeTool: (tool: EditorTool) => void;
  onToggleCameraPreview: () => void;
  onSelectSubIds2D: (ids: string[]) => void;
  onSelectLayer: (id: string | null) => void;
  onDragLayerPosition: (layerId: string, x: number, y: number) => void;
  onTransformLayerScalar: (
    layerId: string,
    prop: 'rotation' | 'scale',
    value: number
  ) => void;
  onUpdateLayerMask: (layerId: string, patch: Partial<LayerMask>) => void;
  onUpdateLayerMesh: (layerId: string, mesh: Mesh2DTopology) => void;
  onUpdateLayerHtml: (layerId: string, snippet: string) => void;
  onSelectSubIndex3D: (idx: number) => void;
  onUpdateMesh3D: (layerId: string, next: EditableMesh3D) => void;
}

function formatSmpteTimecode(seconds: number, fps = 60): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * fps);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

function getCardStyleClasses(effect: MotionLayer['style']['cardEffect']): string {
  switch (effect) {
    case 'glass-frost':
      return 'bg-slate-900/65 backdrop-blur-xl border border-white/15 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.65)]';
    case 'obsidian-edge':
      return 'bg-[#0B0F17]/95 border border-white/10 shadow-2xl';
    case 'bento-slate':
      return 'bg-slate-900/90 border border-slate-700/60 shadow-xl';
    case 'editorial-wire':
      return 'bg-slate-950/75 border border-white/20';
    case 'amber-halo':
      return 'bg-slate-900/80 border border-amber-400/30 shadow-[0_0_40px_-12px_rgba(245,158,11,0.35)]';
    case 'none':
      return '';
  }
}

const VideoLayerElement: React.FC<{
  layer: MotionLayer;
  currentTime: number;
  isPlaying: boolean;
}> = ({ layer, currentTime, isPlaying }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const targetOffset =
    Math.max(0, currentTime - layer.startTime) +
    (layer.content.videoTrimStart ?? 0);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !layer.content.videoUrl) return;
    const seekTarget =
      Number.isFinite(vid.duration) && vid.duration > 0
        ? Math.min(vid.duration, targetOffset)
        : targetOffset;
    if (Math.abs(vid.currentTime - seekTarget) > 0.25) {
      vid.currentTime = seekTarget;
    }
    if (isPlaying) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [targetOffset, isPlaying, layer.content.videoUrl]);

  return (
    <div className="relative w-full h-full overflow-hidden rounded-2xl bg-slate-950">
      {layer.content.videoUrl ? (
        <video
          ref={videoRef}
          src={layer.content.videoUrl}
          muted={layer.content.muted !== false}
          playsInline
          preload="auto"
          className="w-full h-full object-cover pointer-events-none"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
          <Film className="w-8 h-8 text-[#2D7FF9]/80" />
        </div>
      )}
      <div className="absolute bottom-2.5 left-3 px-2 py-0.5 rounded bg-black/60 text-[11px] font-medium text-white/90 pointer-events-none">
        {layer.content.title || layer.name}
      </div>
    </div>
  );
};

const CANONICAL_CIRCLE_MESH = createCircleMesh2D(12);
const CANONICAL_STAR_MESH = createStarMesh2D(5);
const CANONICAL_QUAD_MESH = createDefaultMesh2D();

function isMeshEdited(mesh?: Mesh2DTopology, layerType?: string): boolean {
  if (!mesh) return false;
  const canonical =
    layerType === 'shape-circle' || layerType === 'shape-ring'
      ? CANONICAL_CIRCLE_MESH
      : layerType === 'shape-star'
        ? CANONICAL_STAR_MESH
        : CANONICAL_QUAD_MESH;

  if (mesh.vertices.length !== canonical.vertices.length) return true;
  if ((mesh.faces?.length ?? 1) !== 1) return true;
  if (mesh.cutLines.length > 0) return true;
  if (mesh.insetRatio > 0) return true;
  if ((mesh.extrudeDepth ?? 0) > 0) return true;

  for (let i = 0; i < mesh.vertices.length; i++) {
    const v = mesh.vertices[i];
    const c = canonical.vertices[i];
    if (!c || Math.abs(v.x - c.x) > 0.1 || Math.abs(v.y - c.y) > 0.1) {
      return true;
    }
  }
  return false;
}

const LayerVisualContent: React.FC<{
  layer: MotionLayer;
  mesh: Mesh2DTopology;
  currentTime: number;
  isPlaying: boolean;
}> = ({ layer, mesh, currentTime, isPlaying }) => {
  const accent = layer.style.accentColor || '#2D7FF9';
  const fill = layer.style.fillColor || accent;
  const glowColor = layer.style.glowColor || fill;
  const glowIntensity = layer.style.glowIntensity ?? 0;
  const glowSpread = layer.style.glowSpread ?? 24;
  const strokeColor = layer.style.strokeColor || '#FFFFFF';
  const strokeWidth = layer.style.strokeWidth ?? 2;
  const cornerRadius = layer.style.cornerRadius ?? 16;

  const title = layer.content.title || layer.name;
  const subtitle = layer.content.subtitle;
  const iconSvg = layer.content.iconSvg || getIconSvg(layer.content.iconName);

  const glowFilter =
    glowIntensity > 0
      ? `drop-shadow(0 0 ${Math.round(glowSpread * 0.65)}px ${glowColor})`
      : undefined;

  switch (layer.type) {
    case 'camera-3d':
      return (
        <div className="w-full h-full rounded-xl border-2 border-dashed border-sky-400/75 bg-sky-500/10 flex flex-col items-center justify-center gap-1 text-sky-300 shadow-[0_0_24px_rgba(56,189,248,0.22)]">
          <Camera className="w-5 h-5" />
          <span className="text-[10px] font-mono uppercase tracking-wider">
            CAM {layer.spatial3D?.fov ?? 900}
          </span>
        </div>
      );

    case 'null-3d':
      return (
        <div className="w-full h-full rounded-xl border-2 border-dashed border-violet-400/80 bg-violet-500/10 flex items-center justify-center relative">
          <Crosshair className="w-6 h-6 text-violet-300" />
          <div className="absolute right-2 top-1/2 w-5 h-0.5 bg-rose-400" />
          <div className="absolute bottom-2 left-1/2 w-0.5 h-5 bg-emerald-400" />
          <span className="absolute bottom-1 right-1.5 text-[9px] font-mono text-violet-200">
            NULL
          </span>
        </div>
      );

    case 'shape-circle':
    case 'shape-ring':
    case 'shape-rect': {
      const isRing = layer.type === 'shape-ring';
      const isCircle = layer.type === 'shape-circle';
      const edited = isMeshEdited(mesh, layer.type);
      const faces = getMeshFaces2D(mesh);

      if (!edited && isCircle) {
        return (
          <div
            className="w-full h-full rounded-full"
            style={{
              background: `radial-gradient(circle at 35% 30%, #ffffff40, ${fill})`,
              border:
                strokeWidth > 0
                  ? `${strokeWidth}px solid ${strokeColor}`
                  : undefined,
              boxShadow:
                glowIntensity > 0
                  ? `0 0 ${glowSpread}px ${glowColor}, inset 0 0 ${Math.round(glowSpread * 0.4)}px rgba(255,255,255,0.28)`
                  : undefined,
            }}
          />
        );
      }

      if (!edited && isRing) {
        return (
          <div
            className="w-full h-full rounded-full bg-transparent"
            style={{
              border: `${Math.max(4, strokeWidth)}px solid ${fill}`,
              boxShadow:
                glowIntensity > 0
                  ? `0 0 ${glowSpread}px ${glowColor}, inset 0 0 ${Math.round(glowSpread * 0.5)}px ${glowColor}`
                  : undefined,
            }}
          />
        );
      }

      if (!edited && layer.type === 'shape-rect') {
        return (
          <div
            className="w-full h-full"
            style={{
              background: `linear-gradient(135deg, ${fill}, ${fill}CC)`,
              borderRadius: `${cornerRadius}px`,
              border:
                strokeWidth > 0
                  ? `${strokeWidth}px solid ${strokeColor}`
                  : undefined,
              boxShadow:
                glowIntensity > 0 ? `0 0 ${glowSpread}px ${glowColor}` : undefined,
            }}
          />
        );
      }

      return (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="w-full h-full overflow-visible"
          style={glowFilter ? { filter: glowFilter } : undefined}
        >
          {faces.map((face, fi) => (
            <polygon
              key={fi}
              points={face
                .map((vi) => mesh.vertices[vi])
                .filter(Boolean)
                .map((v) => `${v.x},${v.y}`)
                .join(' ')}
              fill={isRing ? 'transparent' : fill}
              fillOpacity={isRing ? 0 : 0.92}
              stroke={isRing ? fill : strokeColor}
              strokeWidth={isRing ? Math.max(4, strokeWidth) : strokeWidth * 0.7}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      );
    }

    case 'shape-star': {
      const faces = getMeshFaces2D(mesh);
      return (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="w-full h-full overflow-visible"
          style={glowFilter ? { filter: glowFilter } : undefined}
        >
          {faces.map((face, fi) => (
            <polygon
              key={fi}
              points={face
                .map((vi) => mesh.vertices[vi])
                .filter(Boolean)
                .map((v) => `${v.x},${v.y}`)
                .join(' ')}
              fill={fill}
              stroke={strokeColor}
              strokeWidth={strokeWidth * 0.7}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      );
    }

    case 'video-clip':
      return (
        <VideoLayerElement
          layer={layer}
          currentTime={currentTime}
          isPlaying={isPlaying}
        />
      );

    case 'html-custom':
      return (
        <div
          className="w-full"
          dangerouslySetInnerHTML={{
            __html:
              layer.content.htmlSnippet ||
              `<div class="p-4 text-sm text-white">${title}</div>`,
          }}
        />
      );

    case 'media-frame':
      return (
        <div className="relative w-full h-full overflow-hidden rounded-2xl bg-slate-900">
          {layer.content.imageUrl ? (
            <img
              src={layer.content.imageUrl}
              alt={title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover pointer-events-none"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400">
              <span
                className="w-10 h-10 [&>svg]:w-full [&>svg]:h-full"
                dangerouslySetInnerHTML={{ __html: iconSvg }}
              />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent pointer-events-none" />
          <div className="absolute bottom-3 left-4 text-xs font-semibold tracking-wide text-white/90">
            {title}
          </div>
        </div>
      );

    case 'icon-node':
      return (
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: `${accent}22`,
              color: accent,
              border: `1px solid ${accent}44`,
            }}
          >
            <span
              className="w-5 h-5 block [&>svg]:w-full [&>svg]:h-full"
              dangerouslySetInnerHTML={{ __html: iconSvg }}
            />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {title}
            </div>
            {subtitle && (
              <div className="text-xs text-slate-400 truncate">{subtitle}</div>
            )}
          </div>
        </div>
      );

    case 'metric-ring': {
      const val = Math.max(0, Math.min(100, layer.content.metricValue ?? 88));
      const unit = layer.content.metricUnit ?? '%';
      const r = 34;
      const c = 2 * Math.PI * r;
      const offset = c * (1 - val / 100);
      return (
        <div className="flex items-center gap-4">
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r={r}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="6"
              />
              <circle
                cx="40"
                cy="40"
                r={r}
                fill="none"
                stroke={accent}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={offset}
              />
            </svg>
            <span className="absolute text-base font-bold text-white tabular-nums">
              {val}
              {unit}
            </span>
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white">{title}</div>
            {subtitle && (
              <div className="text-xs text-slate-400 mt-0.5">{subtitle}</div>
            )}
          </div>
        </div>
      );
    }

    case 'bar-chart': {
      const bars = layer.content.chartBars?.length
        ? layer.content.chartBars
        : [45, 72, 90, 64, 83];
      const maxVal = Math.max(1, ...bars);
      return (
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-white/90">{title}</span>
            <span
              className="w-4 h-4 block [&>svg]:w-full [&>svg]:h-full"
              style={{ color: accent }}
              dangerouslySetInnerHTML={{ __html: iconSvg }}
            />
          </div>
          <div className="flex items-end gap-2 h-16">
            {bars.map((v, idx) => {
              const h = Math.max(14, Math.round((v / maxVal) * 60));
              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center justify-end h-full"
                >
                  <div
                    className="w-full rounded-t-md transition-all duration-300"
                    style={{
                      height: `${h}px`,
                      background: `linear-gradient(180deg, ${accent}, ${accent}44)`,
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    case 'flow-diagram': {
      const nodes = layer.content.flowNodes?.length
        ? layer.content.flowNodes
        : [
            { label: 'Source', icon: 'sun' },
            { label: 'Core', icon: 'cpu' },
            { label: 'Grid', icon: 'globe' },
          ];
      return (
        <div>
          <div className="text-xs font-semibold text-white/85 mb-2.5">
            {title}
          </div>
          <div className="flex items-center justify-between gap-1">
            {nodes.map((node, idx) => (
              <React.Fragment key={idx}>
                <div className="flex flex-col items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/5 border border-white/10 min-w-[68px]">
                  <span
                    className="w-4 h-4 block [&>svg]:w-full [&>svg]:h-full"
                    style={{ color: accent }}
                    dangerouslySetInnerHTML={{ __html: getIconSvg(node.icon) }}
                  />
                  <span className="text-[11px] font-medium text-slate-200 whitespace-nowrap">
                    {node.label}
                  </span>
                </div>
                {idx < nodes.length - 1 && (
                  <div className="flex-1 h-px bg-gradient-to-r from-white/40 to-sky-400/70 min-w-[12px]" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      );
    }

    case 'visual-card':
    default:
      return (
        <div>
          {layer.content.imageUrl && (
            <img
              src={layer.content.imageUrl}
              alt={title}
              referrerPolicy="no-referrer"
              className="w-full h-28 object-cover rounded-xl mb-3 border border-white/10 pointer-events-none"
            />
          )}
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${accent}22`, color: accent }}
            >
              <span
                className="w-4 h-4 block [&>svg]:w-full [&>svg]:h-full"
                dangerouslySetInnerHTML={{ __html: iconSvg }}
              />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">
                {title}
              </div>
              {subtitle && (
                <div className="text-xs text-slate-400 truncate">
                  {subtitle}
                </div>
              )}
            </div>
          </div>
        </div>
      );
  }
};

function startSafeWindowDrag(
  e: React.PointerEvent,
  onMove: (ev: PointerEvent) => void,
  onDone?: () => void
) {
  let active = true;
  const cleanup = () => {
    if (!active) return;
    active = false;
    window.removeEventListener('pointermove', handleMove);
    window.removeEventListener('pointerup', cleanup, true);
    window.removeEventListener('pointercancel', cleanup, true);
    window.removeEventListener('blur', cleanup);
    onDone?.();
  };
  const handleMove = (ev: PointerEvent) => {
    if (!active) return;
    if (ev.pointerType === 'mouse' && (ev.buttons & 1) === 0) {
      cleanup();
      return;
    }
    onMove(ev);
  };
  window.addEventListener('pointermove', handleMove);
  window.addEventListener('pointerup', cleanup, true);
  window.addEventListener('pointercancel', cleanup, true);
  window.addEventListener('blur', cleanup);
}

export const StageViewport: React.FC<StageViewportProps> = ({
  project,
  currentTime,
  isPlaying,
  selectedLayerId,
  maskEditMode,
  selectionMode,
  activeTool,
  selectedSubIds2D,
  bevelSegments,
  cameraPreviewEnabled,
  meshes3DByLayerId,
  selectedSubIndex3D,
  projection,
  shading,
  viewportZoom,
  onChangeProjection,
  onChangeShading,
  onChangeTool,
  onToggleCameraPreview,
  onSelectSubIds2D,
  onSelectLayer,
  onDragLayerPosition,
  onTransformLayerScalar,
  onUpdateLayerMask,
  onUpdateLayerMesh,
  onUpdateLayerHtml,
  onSelectSubIndex3D,
  onUpdateMesh3D,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'stage' | 'code'>('stage');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [orbitAngles, setOrbitAngles] = useState({ yaw: 0.56, pitch: 0.44 });
  const [snapTick, setSnapTick] = useState<{
    yaw: number;
    pitch: number;
    id: number;
  } | null>(null);
  const [hoverLoopCut, setHoverLoopCut] = useState<{
    layerId: string;
    orientation: 'vertical' | 'horizontal';
    posPct: number;
  } | null>(null);
  const [knifeStart2D, setKnifeStart2D] = useState<{
    layerId: string;
    x: number;
    y: number;
  } | null>(null);
  const [knifeCursor2D, setKnifeCursor2D] = useState<{ x: number; y: number } | null>(
    null
  );

  const selectedLayer =
    project.layers.find((l) => l.id === selectedLayerId) ?? null;

  const cameraState = evaluateCameraState(project.layers, currentTime);
  const layers3D = project.layers.filter((l) => l.type === 'mesh-3d');
  const visible2DLayers = project.layers.filter(
    (l) => l.type !== 'mesh-3d' && (projection === '2d' || l.type !== 'camera-3d')
  );

  const computeLoopCutParams = (
    e: React.PointerEvent,
    layerBox: DOMRect
  ): { orientation: 'vertical' | 'horizontal'; posPct: number } => {
    const relX = Math.max(
      6,
      Math.min(94, ((e.clientX - layerBox.left) / Math.max(1, layerBox.width)) * 100)
    );
    const relY = Math.max(
      6,
      Math.min(94, ((e.clientY - layerBox.top) / Math.max(1, layerBox.height)) * 100)
    );
    const distToTopBottom = Math.min(relY, 100 - relY);
    const distToLeftRight = Math.min(relX, 100 - relX);
    const orientation: 'vertical' | 'horizontal' = e.shiftKey
      ? 'horizontal'
      : distToTopBottom <= distToLeftRight
        ? 'vertical'
        : 'horizontal';
    return {
      orientation,
      posPct: orientation === 'vertical' ? relX : relY,
    };
  };

  const handleLayerPointerMove = (e: React.PointerEvent, layer: MotionLayer) => {
    const layerBox = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (activeTool === 'loop-cut') {
      const { orientation, posPct } = computeLoopCutParams(e, layerBox);
      setHoverLoopCut({ layerId: layer.id, orientation, posPct });
    } else if (hoverLoopCut) {
      setHoverLoopCut(null);
    }

    if (activeTool === 'knife' && knifeStart2D?.layerId === layer.id) {
      const relX = Math.max(
        5,
        Math.min(95, ((e.clientX - layerBox.left) / Math.max(1, layerBox.width)) * 100)
      );
      const relY = Math.max(
        5,
        Math.min(95, ((e.clientY - layerBox.top) / Math.max(1, layerBox.height)) * 100)
      );
      setKnifeCursor2D({ x: relX, y: relY });
    }
  };

  const handleLayerPointerDown = (
    e: React.PointerEvent,
    layer: MotionLayer,
    stateRotation: number,
    stateScale: number
  ) => {
    e.stopPropagation();
    onSelectLayer(layer.id);
    if (layer.locked) return;

    const layerBox = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const relX = ((e.clientX - layerBox.left) / Math.max(1, layerBox.width)) * 100;
    const relY = ((e.clientY - layerBox.top) / Math.max(1, layerBox.height)) * 100;

    if (activeTool === 'loop-cut') {
      const { orientation, posPct } = computeLoopCutParams(e, layerBox);
      const mesh = getLayerMesh2D(layer.type, layer.mesh);
      onUpdateLayerMesh(layer.id, applyLoopCut2D(mesh, orientation, posPct));
      return;
    }

    if (activeTool === 'bevel') {
      const mesh = getLayerMesh2D(layer.type, layer.mesh);
      onUpdateLayerMesh(
        layer.id,
        applyBevel2D(mesh, selectionMode, selectedSubIds2D, 0.16, bevelSegments)
      );
      return;
    }

    if (activeTool === 'knife') {
      if (!knifeStart2D || knifeStart2D.layerId !== layer.id) {
        setKnifeStart2D({ layerId: layer.id, x: relX, y: relY });
        setKnifeCursor2D({ x: relX, y: relY });
      } else {
        const mesh = getLayerMesh2D(layer.type, layer.mesh);
        onUpdateLayerMesh(
          layer.id,
          applyKnifeCut2D(
            mesh,
            { x: knifeStart2D.x, y: knifeStart2D.y },
            { x: relX, y: relY }
          )
        );
        setKnifeStart2D(null);
        setKnifeCursor2D(null);
      }
      return;
    }

    const stageEl = stageRef.current;
    if (!stageEl) return;
    const rect = stageEl.getBoundingClientRect();
    setDraggingId(layer.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const startMesh = getLayerMesh2D(layer.type, layer.mesh);

    startSafeWindowDrag(
      e,
      (ev) => {
        if (activeTool === 'rotate') {
          if (selectionMode === 'face' || selectionMode === 'object') {
            const deltaDeg = (ev.clientX - startX) * 0.6;
            onTransformLayerScalar(
              layer.id,
              'rotation',
              Math.max(-180, Math.min(180, Math.round(stateRotation + deltaDeg)))
            );
          } else {
            onUpdateLayerMesh(
              layer.id,
              rotateMeshElements2D(
                startMesh,
                selectionMode,
                selectedSubIds2D,
                (ev.clientX - startX) * 0.5
              )
            );
          }
          return;
        }
        if (activeTool === 'scale') {
          if (selectionMode === 'face' || selectionMode === 'object') {
            const deltaScale = (ev.clientX - startX) * 0.005;
            onTransformLayerScalar(
              layer.id,
              'scale',
              Math.max(
                0.25,
                Math.min(2.2, Number((stateScale + deltaScale).toFixed(2)))
              )
            );
          } else {
            onUpdateLayerMesh(
              layer.id,
              scaleMeshElements2D(
                startMesh,
                selectionMode,
                selectedSubIds2D,
                1 + (ev.clientX - startX) * 0.006
              )
            );
          }
          return;
        }
        if (activeTool === 'extrude') {
          const step = Math.round((ev.clientX - startX) * 0.15);
          onUpdateLayerMesh(
            layer.id,
            applyExtrude2D(startMesh, selectionMode, selectedSubIds2D, step)
          );
          return;
        }
        if (activeTool === 'inset') {
          const ratio = Math.max(
            0.04,
            Math.min(
              0.42,
              Number(
                ((startMesh.insetRatio || 0.08) + (ev.clientX - startX) * 0.002).toFixed(2)
              )
            )
          );
          onUpdateLayerMesh(layer.id, { ...startMesh, insetRatio: ratio });
          return;
        }

        const nextX = Math.max(
          5,
          Math.min(95, ((ev.clientX - rect.left) / rect.width) * 100)
        );
        const nextY = Math.max(
          5,
          Math.min(95, ((ev.clientY - rect.top) / rect.height) * 100)
        );
        onDragLayerPosition(
          layer.id,
          Math.round(nextX * 10) / 10,
          Math.round(nextY * 10) / 10
        );
      },
      () => setDraggingId(null)
    );
  };

  const handleSubMeshPointerDown = (
    e: React.PointerEvent,
    layer: MotionLayer,
    subMode: 'vertex' | 'edge' | 'face',
    subId: string
  ) => {
    e.stopPropagation();
    onSelectLayer(layer.id);
    onSelectSubIds2D([subId]);
    if (layer.locked) return;

    const layerBox = (e.currentTarget.closest(
      '[data-testid^="stage-layer-"]'
    ) as HTMLElement | null)?.getBoundingClientRect();
    if (!layerBox) return;

    if (activeTool === 'loop-cut') {
      const { orientation, posPct } = computeLoopCutParams(e, layerBox);
      onUpdateLayerMesh(
        layer.id,
        applyLoopCut2D(getLayerMesh2D(layer.type, layer.mesh), orientation, posPct)
      );
      return;
    }

    if (activeTool === 'bevel') {
      onUpdateLayerMesh(
        layer.id,
        applyBevel2D(
          getLayerMesh2D(layer.type, layer.mesh),
          subMode,
          [subId],
          0.18,
          bevelSegments
        )
      );
      return;
    }

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const baseMesh = getLayerMesh2D(layer.type, layer.mesh);

    startSafeWindowDrag(e, (ev) => {
      const dxPct = ((ev.clientX - startClientX) / Math.max(1, layerBox.width)) * 100;
      const dyPct = ((ev.clientY - startClientY) / Math.max(1, layerBox.height)) * 100;

      if (activeTool === 'rotate') {
        onUpdateLayerMesh(
          layer.id,
          rotateMeshElements2D(baseMesh, subMode, [subId], dxPct * 1.1)
        );
      } else if (activeTool === 'scale') {
        onUpdateLayerMesh(
          layer.id,
          scaleMeshElements2D(baseMesh, subMode, [subId], 1 + dxPct * 0.015)
        );
      } else if (activeTool === 'extrude') {
        onUpdateLayerMesh(
          layer.id,
          applyExtrude2D(baseMesh, subMode, [subId], Math.hypot(dxPct, dyPct) * 0.5)
        );
      } else if (activeTool === 'inset') {
        onUpdateLayerMesh(layer.id, applyInsetFace2D(baseMesh, 0.06));
      } else {
        onUpdateLayerMesh(
          layer.id,
          moveMeshElements2D(baseMesh, subMode, [subId], dxPct, dyPct)
        );
      }
    });
  };

  const handleMaskOverlayDrag = (
    e: React.PointerEvent,
    layer: MotionLayer,
    mode: 'move' | 'resize'
  ) => {
    e.stopPropagation();
    const mask = { ...DEFAULT_LAYER_MASK, ...layer.mask };
    const layerBox = (e.currentTarget.closest(
      '[data-testid^="stage-layer-"]'
    ) as HTMLElement | null)?.getBoundingClientRect();
    if (!layerBox) return;

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startX = mask.x;
    const startY = mask.y;
    const startW = mask.width;
    const startH = mask.height;

    startSafeWindowDrag(e, (ev) => {
      const dxPct = ((ev.clientX - startClientX) / Math.max(1, layerBox.width)) * 100;
      const dyPct = ((ev.clientY - startClientY) / Math.max(1, layerBox.height)) * 100;
      if (mode === 'move') {
        onUpdateLayerMask(layer.id, {
          x: Math.round(Math.max(0, Math.min(100, startX + dxPct))),
          y: Math.round(Math.max(0, Math.min(100, startY + dyPct))),
        });
      } else {
        onUpdateLayerMask(layer.id, {
          width: Math.round(Math.max(12, Math.min(100, startW + dxPct * 2))),
          height: Math.round(Math.max(12, Math.min(100, startH + dyPct * 2))),
        });
      }
    });
  };

  // Compute interactive XYZ Gizmo projection from orbitAngles
  const cosY = Math.cos(orbitAngles.yaw);
  const sinY = Math.sin(orbitAngles.yaw);
  const cosP = Math.cos(orbitAngles.pitch);
  const sinP = Math.sin(orbitAngles.pitch);
  const projectAxis = (ax: number, ay: number, az: number) => {
    const rx = ax * cosY - az * sinY;
    const rz = ax * sinY + az * cosY;
    const ry = ay * cosP - rz * sinP;
    return { x: 34 + rx * 20, y: 34 - ry * 20 };
  };
  const gx = projectAxis(1, 0, 0);
  const gy = projectAxis(0, 1, 0);
  const gz = projectAxis(0, 0, 1);

  const worldCameraTransform =
    cameraPreviewEnabled && cameraState.active && projection === '2d'
      ? `perspective(${cameraState.fov}px) translate3d(${((50 - cameraState.x) * 3.5).toFixed(1)}px, ${((50 - cameraState.y) * 3.5).toFixed(1)}px, ${cameraState.z}px) scale(${cameraState.scale.toFixed(3)}) rotateX(${(-cameraState.rotateX).toFixed(1)}deg) rotateY(${(-cameraState.rotateY).toFixed(1)}deg) rotateZ(${(-cameraState.rotateZ).toFixed(1)}deg)`
      : undefined;

  return (
    <section
      id="stage"
      aria-label="Motion Studio Unified 3D and 2D Viewport"
      className="flex-1 min-w-0 bg-[#0D1320] border border-[#243047] rounded-[8px] relative overflow-hidden flex flex-col"
    >
      {/* Top-Left Dropdowns: Perspective + Solid View */}
      <div className="absolute top-2.5 left-2.5 z-30 flex items-center gap-1.5">
        <div className="relative flex items-center">
          <select
            aria-label="Viewport Projection"
            data-testid="viewport-projection-select"
            value={projection}
            onChange={(e) => {
              setViewMode('stage');
              onChangeProjection(e.target.value as ViewportProjection);
            }}
            className="appearance-none pl-2.5 pr-6 py-1 text-[11px] font-medium rounded-[6px] bg-[#161F31]/95 border border-[#293854] text-slate-200 hover:border-[#3A4F75] focus:outline-none cursor-pointer"
          >
            <option value="perspective">Perspective</option>
            <option value="orthographic">Orthographic</option>
            <option value="camera">Camera View</option>
            <option value="2d">2D Stage</option>
          </select>
          <ChevronDown className="w-3 h-3 text-slate-400 absolute right-1.5 pointer-events-none" />
        </div>

        <div className="relative flex items-center">
          <select
            aria-label="Viewport Shading Mode"
            data-testid="viewport-shading-select"
            value={viewMode === 'code' ? 'code' : shading}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'code') {
                setViewMode('code');
              } else {
                setViewMode('stage');
                onChangeShading(val as ViewportShading);
              }
            }}
            className="appearance-none pl-2.5 pr-6 py-1 text-[11px] font-medium rounded-[6px] bg-[#161F31]/95 border border-[#293854] text-slate-200 hover:border-[#3A4F75] focus:outline-none cursor-pointer"
          >
            <option value="solid">Solid View</option>
            <option value="wireframe">Wireframe</option>
            <option value="rendered">Rendered</option>
            <option value="code">HTML Code</option>
          </select>
          <ChevronDown className="w-3 h-3 text-slate-400 absolute right-1.5 pointer-events-none" />
        </div>
      </div>

      {/* Top-Right Interactive XYZ Orientation Gizmo */}
      <div
        aria-label="3D Axis Orientation Gizmo"
        className="absolute top-2.5 right-2.5 z-30 w-[68px] h-[68px] rounded-full bg-[#101726]/70 border border-[#243047]/80 flex items-center justify-center"
      >
        <svg viewBox="0 0 68 68" className="w-full h-full">
          <line
            x1={34}
            y1={34}
            x2={gx.x}
            y2={gx.y}
            stroke="#EF4444"
            strokeWidth="2"
          />
          <line
            x1={34}
            y1={34}
            x2={gy.x}
            y2={gy.y}
            stroke="#22C55E"
            strokeWidth="2"
          />
          <line
            x1={34}
            y1={34}
            x2={gz.x}
            y2={gz.y}
            stroke="#3B82F6"
            strokeWidth="2"
          />
          <g
            className="cursor-pointer"
            onClick={() =>
              setSnapTick({ yaw: Math.PI / 2, pitch: 0.15, id: Date.now() })
            }
          >
            <circle cx={gx.x} cy={gx.y} r="6.5" fill="#EF4444" />
            <text
              x={gx.x}
              y={gx.y + 3}
              textAnchor="middle"
              fontSize="7.5"
              fontWeight="bold"
              fill="#FFFFFF"
            >
              X
            </text>
          </g>
          <g
            className="cursor-pointer"
            onClick={() => setSnapTick({ yaw: 0.05, pitch: 1.42, id: Date.now() })}
          >
            <circle cx={gy.x} cy={gy.y} r="6.5" fill="#22C55E" />
            <text
              x={gy.x}
              y={gy.y + 3}
              textAnchor="middle"
              fontSize="7.5"
              fontWeight="bold"
              fill="#FFFFFF"
            >
              Y
            </text>
          </g>
          <g
            className="cursor-pointer"
            onClick={() => setSnapTick({ yaw: 0, pitch: 0.15, id: Date.now() })}
          >
            <circle cx={gz.x} cy={gz.y} r="6.5" fill="#3B82F6" />
            <text
              x={gz.x}
              y={gz.y + 3}
              textAnchor="middle"
              fontSize="7.5"
              fontWeight="bold"
              fill="#FFFFFF"
            >
              Z
            </text>
          </g>
        </svg>
      </div>

      {/* Right-Edge Floating Viewport Utility Buttons */}
      <div className="absolute right-2.5 top-[102px] z-30 flex flex-col gap-1.5">
        <button
          type="button"
          title="Toggle Camera Perspective"
          aria-label="Toggle Camera Perspective"
          onClick={() => {
            onToggleCameraPreview();
            onChangeProjection(
              projection === 'camera' ? 'perspective' : 'camera'
            );
          }}
          className={`w-7 h-7 rounded-[6px] border flex items-center justify-center transition-colors ${
            projection === 'camera'
              ? 'bg-[#2563EB] border-[#3B82F6] text-white'
              : 'bg-[#161F31]/90 border-[#26354F] text-slate-300 hover:text-white'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Toggle Studio Lighting / Rendered Shading"
          aria-label="Toggle Lighting Mode"
          onClick={() =>
            onChangeShading(shading === 'rendered' ? 'solid' : 'rendered')
          }
          className={`w-7 h-7 rounded-[6px] border flex items-center justify-center transition-colors ${
            shading === 'rendered'
              ? 'bg-[#2563EB] border-[#3B82F6] text-white'
              : 'bg-[#161F31]/90 border-[#26354F] text-slate-300 hover:text-white'
          }`}
        >
          <Sun className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Reset Orbit View"
          aria-label="Reset Orbit View"
          onClick={() =>
            setSnapTick({ yaw: 0.56, pitch: 0.44, id: Date.now() })
          }
          className="w-7 h-7 rounded-[6px] bg-[#161F31]/90 border border-[#26354F] text-slate-300 hover:text-white flex items-center justify-center transition-colors"
        >
          <Move className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Frame Selected Object"
          aria-label="Frame Selected Object"
          onClick={() =>
            setSnapTick({ yaw: 0.48, pitch: 0.38, id: Date.now() })
          }
          className="w-7 h-7 rounded-[6px] bg-[#161F31]/90 border border-[#26354F] text-slate-300 hover:text-white flex items-center justify-center transition-colors"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main Unified Viewport Canvas */}
      {viewMode === 'stage' ? (
        <div
          ref={stageRef}
          data-testid="motion-stage"
          style={{
            background: project.background,
            transform:
              viewportZoom !== 100
                ? `scale(${(viewportZoom / 100).toFixed(2)})`
                : undefined,
          }}
          className="relative flex-1 w-full h-full overflow-hidden select-none transition-transform duration-150"
        >
          {/* Real Three.js 3D Perspective Viewport */}
          {projection !== '2d' && (
            <div className="absolute inset-0 z-10">
              <StudioPerspectiveStage3D
                layers3D={layers3D}
                meshes3DByLayerId={meshes3DByLayerId}
                selectedLayerId={selectedLayerId}
                selectionMode={selectionMode}
                activeTool={activeTool}
                selectedSubIndex={selectedSubIndex3D}
                currentTime={currentTime}
                cameraState={cameraState}
                projection={projection}
                shading={shading}
                cameraAnglesTick={snapTick}
                onOrbitAngles={(yaw, pitch) => setOrbitAngles({ yaw, pitch })}
                onSelectLayer={(id) => onSelectLayer(id)}
                onSelectSubIndex={onSelectSubIndex3D}
                onUpdateMesh3D={onUpdateMesh3D}
              />
            </div>
          )}

          {/* Unified 2D Motion / HTML / Shape / Mask Overlay */}
          <div
            data-testid="stage-world"
            style={{ transform: worldCameraTransform }}
            className="absolute inset-0 z-20 pointer-events-none"
          >
            {visible2DLayers
              .sort((a, b) => a.zIndex - b.zIndex)
              .map((layer) => {
                const state = evaluateWorldLayerTransform(
                  layer,
                  project.layers,
                  currentTime
                );
                if (!state.active) return null;

                const isSelected = layer.id === selectedLayerId;
                const cardClasses = getCardStyleClasses(layer.style.cardEffect);
                const modEval = evaluate2DModifiers(layer, currentTime);
                const mesh = modEval.mesh;
                const isShapeOrGizmo =
                  layer.type.startsWith('shape-') ||
                  layer.type === 'camera-3d' ||
                  layer.type === 'null-3d';

                const faces = getMeshFaces2D(mesh);
                const edges = getMeshEdges2D(mesh);
                const insetVerts = getInsetPolygonVertices(mesh);
                const tiltX = (mesh.tiltX || 0) + state.rotateX;
                const tiltY = (mesh.tiltY || 0) + state.rotateY;
                const extrudeD = mesh.extrudeDepth || 0;

                const maskClip = computeMaskClipPath(layer.mask);
                const multiClipId = `mesh_clip_${layer.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
                const useMultiSvgClip =
                  !maskClip && !isShapeOrGizmo && faces.length > 1;
                const meshClip = isShapeOrGizmo
                  ? undefined
                  : useMultiSvgClip
                    ? `url(#${multiClipId})`
                    : computeMeshClipPath(mesh);
                const activeClipPath = maskClip || meshClip;

                const activeMask = layer.mask?.enabled
                  ? { ...DEFAULT_LAYER_MASK, ...layer.mask }
                  : null;

                const showMeshControls =
                  layer.type !== 'camera-3d' &&
                  layer.type !== 'null-3d' &&
                  isSelected &&
                  (selectionMode === 'vertex' ||
                    selectionMode === 'edge' ||
                    activeTool !== 'select' ||
                    mesh.cutLines.length > 0 ||
                    mesh.insetRatio > 0 ||
                    extrudeD > 0);

                return (
                  <React.Fragment key={layer.id}>
                    {modEval.instances.slice(1).map((inst) => (
                      <div
                        key={`${layer.id}_${inst.key}`}
                        aria-hidden="true"
                        style={{
                          left: `${Math.max(2, Math.min(98, state.x + inst.dxPct))}%`,
                          top: `${Math.max(2, Math.min(98, state.y + inst.dyPct))}%`,
                          width: `${layer.style.width}px`,
                          height: layer.style.height
                            ? `${layer.style.height}px`
                            : undefined,
                          zIndex: Math.max(0, layer.zIndex - 1),
                          opacity: (state.opacity / 100) * inst.opacityMul,
                          clipPath: activeClipPath,
                          transform: `translate(-50%, -50%) rotateX(${tiltX}deg) rotateY(${tiltY}deg) scale(${(state.scale + modEval.waveScaleOffset) * inst.scaleX}, ${(state.scale + modEval.waveScaleOffset) * inst.scaleY}) rotate(${(state.rotation + modEval.waveTiltDeg + inst.rotateOffset).toFixed(1)}deg)`,
                        }}
                        className={`absolute pointer-events-none ${cardClasses} ${
                          isShapeOrGizmo ? '' : layer.style.tailwindClasses
                        }`}
                      >
                        <LayerVisualContent
                          layer={layer}
                          mesh={mesh}
                          currentTime={currentTime}
                          isPlaying={isPlaying}
                        />
                      </div>
                    ))}

                    <div
                      data-testid={`stage-layer-${layer.id}`}
                      data-layer-type={layer.type}
                      data-layer-name={layer.name}
                      onPointerMove={(e) => handleLayerPointerMove(e, layer)}
                      onPointerLeave={() => {
                        if (hoverLoopCut?.layerId === layer.id) {
                          setHoverLoopCut(null);
                        }
                      }}
                      onPointerDown={(e) =>
                        handleLayerPointerDown(
                          e,
                          layer,
                          state.rotation,
                          state.scale
                        )
                      }
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        left: `${state.x}%`,
                        top: `${state.y}%`,
                        width: `${layer.style.width}px`,
                        height: layer.style.height
                          ? `${layer.style.height}px`
                          : undefined,
                        zIndex: layer.zIndex,
                        opacity: state.opacity / 100,
                        filter:
                          state.blur > 0.1
                            ? `blur(${state.blur.toFixed(1)}px)`
                            : undefined,
                        transform: `translate(-50%, -50%) rotateX(${tiltX}deg) rotateY(${tiltY}deg) scale(${(state.scale + modEval.waveScaleOffset).toFixed(3)}) rotate(${(state.rotation + modEval.waveTiltDeg).toFixed(1)}deg)`,
                        cursor: layer.locked
                          ? 'not-allowed'
                          : activeTool === 'knife' || activeTool === 'loop-cut'
                            ? 'crosshair'
                            : draggingId === layer.id
                              ? 'grabbing'
                              : 'grab',
                      }}
                      className={`absolute pointer-events-auto transition-shadow ${
                        isSelected
                          ? 'ring-2 ring-[#F59E0B] ring-offset-2 ring-offset-[#0D1320] rounded-2xl'
                          : ''
                      }`}
                    >
                      <div
                        style={
                          activeClipPath ? { clipPath: activeClipPath } : undefined
                        }
                        className={`w-full h-full ${cardClasses} ${
                          isShapeOrGizmo ? '' : layer.style.tailwindClasses
                        }`}
                      >
                        {useMultiSvgClip && (
                          <svg
                            width="0"
                            height="0"
                            aria-hidden="true"
                            className="absolute pointer-events-none"
                          >
                            <defs>
                              <clipPath
                                id={multiClipId}
                                clipPathUnits="objectBoundingBox"
                              >
                                {faces.map((face, fi) => (
                                  <polygon
                                    key={fi}
                                    points={face
                                      .map((vi) => mesh.vertices[vi])
                                      .filter(Boolean)
                                      .map(
                                        (v) =>
                                          `${(v.x / 100).toFixed(4)},${(v.y / 100).toFixed(4)}`
                                      )
                                      .join(' ')}
                                  />
                                ))}
                              </clipPath>
                            </defs>
                          </svg>
                        )}
                        <LayerVisualContent
                          layer={layer}
                          mesh={mesh}
                          currentTime={currentTime}
                          isPlaying={isPlaying}
                        />
                      </div>

                      {(showMeshControls ||
                        hoverLoopCut?.layerId === layer.id ||
                        mesh.cutLines.length > 0 ||
                        mesh.insetRatio > 0) && (
                        <svg
                          viewBox="0 0 100 100"
                          preserveAspectRatio="none"
                          className="absolute inset-0 w-full h-full overflow-visible pointer-events-none z-20"
                        >
                          {isSelected &&
                            selectionMode === 'face' &&
                            faces.map((face, fi) => {
                              const fId = `f${fi}`;
                              const isFaceSel =
                                selectedSubIds2D.includes(fId) ||
                                (selectedSubIds2D.length === 0 && fi === 0);
                              return (
                                <polygon
                                  key={fId}
                                  data-testid={`mesh-face-${fId}`}
                                  points={face
                                    .map((vi) => mesh.vertices[vi])
                                    .filter(Boolean)
                                    .map((v) => `${v.x},${v.y}`)
                                    .join(' ')}
                                  fill={
                                    isFaceSel
                                      ? 'rgba(245, 158, 11, 0.18)'
                                      : 'rgba(56, 189, 248, 0.08)'
                                  }
                                  stroke={isFaceSel ? '#F59E0B' : '#38BDF8'}
                                  strokeWidth={isFaceSel ? 1.6 : 1.0}
                                  vectorEffect="non-scaling-stroke"
                                  className="pointer-events-auto cursor-pointer"
                                  onPointerDown={(e) =>
                                    handleSubMeshPointerDown(e, layer, 'face', fId)
                                  }
                                />
                              );
                            })}

                          {insetVerts.length >= 3 && (
                            <polygon
                              points={insetVerts
                                .map((v) => `${v.x},${v.y}`)
                                .join(' ')}
                              fill="none"
                              stroke="#38BDF8"
                              strokeWidth="1.5"
                              strokeDasharray="3 2"
                              vectorEffect="non-scaling-stroke"
                            />
                          )}

                          {mesh.cutLines.map((c) => (
                            <line
                              key={c.id}
                              x1={c.x1}
                              y1={c.y1}
                              x2={c.x2}
                              y2={c.y2}
                              stroke="#F43F5E"
                              strokeWidth="1.6"
                              strokeDasharray="3 2"
                              vectorEffect="non-scaling-stroke"
                            />
                          ))}

                          {hoverLoopCut?.layerId === layer.id && (
                            <line
                              data-testid="loop-cut-preview"
                              data-orientation={hoverLoopCut.orientation}
                              x1={
                                hoverLoopCut.orientation === 'vertical'
                                  ? hoverLoopCut.posPct
                                  : 0
                              }
                              y1={
                                hoverLoopCut.orientation === 'vertical'
                                  ? 0
                                  : hoverLoopCut.posPct
                              }
                              x2={
                                hoverLoopCut.orientation === 'vertical'
                                  ? hoverLoopCut.posPct
                                  : 100
                              }
                              y2={
                                hoverLoopCut.orientation === 'vertical'
                                  ? 100
                                  : hoverLoopCut.posPct
                              }
                              stroke="#FACC15"
                              strokeWidth="2.8"
                              strokeDasharray="4 2"
                              vectorEffect="non-scaling-stroke"
                            />
                          )}

                          {knifeStart2D?.layerId === layer.id && knifeCursor2D && (
                            <line
                              x1={knifeStart2D.x}
                              y1={knifeStart2D.y}
                              x2={knifeCursor2D.x}
                              y2={knifeCursor2D.y}
                              stroke="#F43F5E"
                              strokeWidth="2"
                              strokeDasharray="3 2"
                              vectorEffect="non-scaling-stroke"
                            />
                          )}

                          {isSelected &&
                            selectionMode === 'edge' &&
                            edges.map((edge) => {
                              const edgeSel = selectedSubIds2D.includes(edge.id);
                              return (
                                <line
                                  key={edge.id}
                                  data-testid={`mesh-edge-${edge.id}`}
                                  x1={edge.a.x}
                                  y1={edge.a.y}
                                  x2={edge.b.x}
                                  y2={edge.b.y}
                                  stroke={edgeSel ? '#F59E0B' : '#38BDF8'}
                                  strokeWidth={edgeSel ? 4.5 : 3.2}
                                  vectorEffect="non-scaling-stroke"
                                  className="pointer-events-auto cursor-pointer"
                                  onPointerDown={(e) =>
                                    handleSubMeshPointerDown(
                                      e,
                                      layer,
                                      'edge',
                                      edge.id
                                    )
                                  }
                                />
                              );
                            })}
                        </svg>
                      )}

                      {isSelected &&
                        selectionMode === 'vertex' &&
                        mesh.vertices.map((v) => {
                          const vSel = selectedSubIds2D.includes(v.id);
                          return (
                            <button
                              key={v.id}
                              type="button"
                              aria-label={`Vertex ${v.id}`}
                              data-testid={`mesh-vertex-${v.id}`}
                              onPointerDown={(e) =>
                                handleSubMeshPointerDown(e, layer, 'vertex', v.id)
                              }
                              style={{ left: `${v.x}%`, top: `${v.y}%` }}
                              className={`absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-slate-950 z-30 cursor-move transition-transform hover:scale-125 ${
                                vSel ? 'bg-amber-400 scale-125' : 'bg-sky-400'
                              }`}
                            />
                          );
                        })}

                      {isSelected && maskEditMode && activeMask && (
                        <div
                          data-testid="mask-frame-overlay"
                          onPointerDown={(e) =>
                            handleMaskOverlayDrag(e, layer, 'move')
                          }
                          style={{
                            left: `${activeMask.x - activeMask.width / 2}%`,
                            top: `${activeMask.y - activeMask.height / 2}%`,
                            width: `${activeMask.width}%`,
                            height: `${activeMask.height}%`,
                            borderRadius:
                              activeMask.shape === 'circle'
                                ? '50%'
                                : activeMask.shape === 'rounded'
                                  ? `${activeMask.radius}%`
                                  : '2px',
                          }}
                          className="absolute border-2 border-dashed border-sky-400 bg-sky-400/10 cursor-move z-30"
                        >
                          <button
                            type="button"
                            aria-label="Resize layer mask"
                            data-testid="mask-resize-handle"
                            onPointerDown={(e) =>
                              handleMaskOverlayDrag(e, layer, 'resize')
                            }
                            className="absolute -bottom-2 -right-2 w-4 h-4 rounded-sm bg-sky-400 border border-slate-950 cursor-nwse-resize shadow"
                          />
                        </div>
                      )}
                    </div>
                  </React.Fragment>
                );
              })}

            {project.layers.length === 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <Sparkles className="w-8 h-8 text-[#2D7FF9] mb-2" />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 pt-12 p-4 flex flex-col gap-3 overflow-hidden">
          {selectedLayer && selectedLayer.type === 'html-custom' ? (
            <textarea
              aria-label="Edit custom HTML and Tailwind snippet"
              value={selectedLayer.content.htmlSnippet || ''}
              onChange={(e) =>
                onUpdateLayerHtml(selectedLayer.id, e.target.value)
              }
              className="flex-1 w-full p-4 rounded-xl bg-[#0B0F17] border border-[#243047] font-mono text-xs text-sky-100 focus:outline-none focus:border-[#2D7FF9] resize-none"
            />
          ) : (
            <pre className="flex-1 w-full p-4 rounded-xl bg-[#0B0F17] border border-[#243047] font-mono text-[11px] text-slate-300 overflow-auto">
              {exportProjectToHtml(project)}
            </pre>
          )}
        </div>
      )}

      {/* Bottom-Left Floating Viewport Controls + Timecode Badge */}
      <div className="absolute bottom-2.5 left-2.5 z-30 flex items-center gap-2">
        <div className="flex items-center gap-1 p-1 rounded-[7px] bg-[#141B29]/95 border border-[#26354F] shadow-xl">
          {(
            [
              {
                tool: 'select' as EditorTool,
                title: 'Select',
                icon: <MousePointer className="w-3.5 h-3.5" />,
              },
              {
                tool: 'inset' as EditorTool,
                title: '3D Cursor',
                icon: <Crosshair className="w-3.5 h-3.5" />,
              },
              {
                tool: 'move' as EditorTool,
                title: 'Move',
                icon: <Move className="w-3.5 h-3.5" />,
              },
              {
                tool: 'rotate' as EditorTool,
                title: 'Rotate',
                icon: <RotateCw className="w-3.5 h-3.5" />,
              },
              {
                tool: 'scale' as EditorTool,
                title: 'Scale',
                icon: <Scaling className="w-3.5 h-3.5" />,
              },
              {
                tool: 'extrude' as EditorTool,
                title: 'Transform',
                icon: <Grid2X2 className="w-3.5 h-3.5" />,
              },
            ]
          ).map((btn) => {
            const active = activeTool === btn.tool;
            return (
              <button
                key={btn.tool}
                type="button"
                title={btn.title}
                aria-label={btn.title}
                onClick={() => onChangeTool(btn.tool)}
                className={`w-7 h-7 rounded-[5px] flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-300 hover:text-white hover:bg-[#1E2A3F]'
                }`}
              >
                {btn.icon}
              </button>
            );
          })}
        </div>

        <div
          data-testid="viewport-timecode"
          className="px-3 py-1.5 rounded-[7px] bg-[#141B29]/95 border border-[#26354F] font-mono text-[11.5px] text-slate-200 tabular-nums shadow-xl"
        >
          {formatSmpteTimecode(currentTime, project.fps || 60)}
        </div>
      </div>
    </section>
  );
};
