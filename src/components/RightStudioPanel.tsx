import React, { useEffect, useState } from 'react';
import {
  Activity,
  Atom,
  BarChart3,
  Box,
  Camera,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Circle,
  Code2,
  Copy,
  CopyPlus,
  Crosshair,
  Diamond,
  Disc,
  Eye,
  EyeOff,
  Film,
  FlipHorizontal2,
  Folder,
  GitBranch,
  Globe,
  Grid2X2,
  Hexagon,
  Image as ImageIcon,
  Layers,
  Link2,
  Lock,
  Mic,
  Palette,
  Printer,
  RotateCcw,
  Scissors,
  Search,
  Sparkles,
  Square,
  SquareDashedBottom,
  Star,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  Waves,
  Wrench,
} from 'lucide-react';
import type {
  AnimatableProperty,
  CardEffect,
  HoverEffect,
  LayerMask,
  LayerType,
  MaskShape,
  Mesh2DTopology,
  ModifierType,
  MotionLayer,
  SelectionMode,
  StudioModifier,
  TransitionEffect,
} from '../engine/types';
import {
  DEFAULT_LAYER_MASK,
  PROPERTY_META,
  formatTimecode,
  hasKeyframeNear,
  interpolateProperty,
} from '../engine/interpolation';
import {
  PRESET_ICONS,
  STUDIO_MEDIA_ASSETS,
  getIconSvg,
} from '../engine/presets';
import {
  getLayerMesh2D,
  type EditableMesh3D,
} from '../engine/meshTopology';

interface IconSearchResult {
  id: string;
  label: string;
  category: string;
  svg: string;
  source: string;
}

type InspectorTab =
  | 'render'
  | 'output'
  | 'layers'
  | 'world'
  | 'object'
  | 'modifiers'
  | 'constraints'
  | 'physics'
  | 'particles'
  | 'material'
  | 'media';

interface RightStudioPanelProps {
  selectionMode: SelectionMode;
  layers: MotionLayer[];
  selectedLayer: MotionLayer | null;
  currentTime: number;
  duration: number;
  aspectRatio: '16:9' | '9:16' | '1:1';
  maskEditMode: boolean;
  bevelSegments: number;
  selectedMesh3D: EditableMesh3D | null;
  selectedSubIndex3D: number;
  onChangeBevelSegments: (segs: number) => void;
  onChangeAspectRatio: (ratio: '16:9' | '9:16' | '1:1') => void;
  onSelectLayer: (id: string) => void;
  onAddLayer: (type: LayerType, overrides?: Partial<MotionLayer>) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onMoveLayer: (id: string, direction: 'up' | 'down') => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onUpdateLayer: (id: string, updater: (layer: MotionLayer) => MotionLayer) => void;
  onUpdateLayerMesh: (id: string, mesh: Mesh2DTopology) => void;
  onToggleKeyframe: (layerId: string, prop: AnimatableProperty, value: number) => void;
  onSetPropertyValue: (layerId: string, prop: AnimatableProperty, value: number) => void;
  onToggleMaskEditMode: () => void;
  onSplitLayer: (layerId: string) => void;
  onApplyIconToSelected: (iconName: string, iconSvg: string) => void;
  onOpenAiModal: () => void;
  onOpenVideoCreator: () => void;
  onOpenExportModal: () => void;
  onTriggerLoopCut: () => void;
  onTriggerExtrude: () => void;
  onTriggerInsetFace: () => void;
  onTriggerBevel: () => void;
  onTriggerSubdivide: () => void;
  onTriggerDeleteMesh: () => void;
  onResetMesh: () => void;
  onAddModifier: (type: ModifierType) => void;
  onUpdateModifier: (modId: string, patch: Partial<StudioModifier>) => void;
  onRemoveModifier: (modId: string) => void;
  onMoveModifier: (modId: string, dir: 'up' | 'down') => void;
  onUpdateMesh3D: (layerId: string, updater: (mesh: EditableMesh3D) => EditableMesh3D) => void;
  onSelectSubIndex3D: (idx: number) => void;
}

const ACCENT_SWATCHES = [
  '#CBD5E1',
  '#2D7FF9',
  '#F59E0B',
  '#10B981',
  '#A78BFA',
  '#F43F5E',
];

const CARD_EFFECTS: Array<{ value: CardEffect; label: string }> = [
  { value: 'glass-frost', label: 'Glass' },
  { value: 'obsidian-edge', label: 'Obsidian' },
  { value: 'bento-slate', label: 'Bento' },
  { value: 'editorial-wire', label: 'Wire' },
  { value: 'amber-halo', label: 'Halo' },
  { value: 'none', label: 'None' },
];

const HOVER_EFFECTS: Array<{ value: HoverEffect; label: string }> = [
  { value: 'lift-glow', label: 'Lift' },
  { value: 'tilt-3d', label: 'Tilt' },
  { value: 'shimmer-sweep', label: 'Shimmer' },
  { value: 'magnetic-scale', label: 'Scale' },
  { value: 'border-pulse', label: 'Pulse' },
  { value: 'none', label: 'None' },
];

const TRANSITION_EFFECTS: Array<{ value: TransitionEffect; label: string }> = [
  { value: 'spring-pop', label: 'Spring' },
  { value: 'slide-up', label: 'Slide' },
  { value: 'blur-resolve', label: 'Blur' },
  { value: 'clip-wipe', label: 'Wipe' },
  { value: 'none', label: 'None' },
];

const QUICK_ADD_SHAPES_AND_3D: Array<{
  type: LayerType;
  label: string;
  color: string;
  overrides?: Partial<MotionLayer>;
  icon: React.ReactNode;
}> = [
  { type: 'shape-circle', label: 'Circle', color: 'text-amber-300', icon: <Circle className="w-3.5 h-3.5" /> },
  { type: 'shape-rect', label: 'Rect', color: 'text-sky-300', icon: <Square className="w-3.5 h-3.5" /> },
  { type: 'shape-star', label: 'Star', color: 'text-rose-300', icon: <Star className="w-3.5 h-3.5" /> },
  { type: 'shape-ring', label: 'Ring', color: 'text-emerald-300', icon: <Disc className="w-3.5 h-3.5" /> },
  { type: 'camera-3d', label: 'Camera', color: 'text-sky-400', icon: <Camera className="w-3.5 h-3.5" /> },
  { type: 'null-3d', label: 'Null', color: 'text-violet-400', icon: <Crosshair className="w-3.5 h-3.5" /> },
  {
    type: 'mesh-3d',
    label: 'Cube 3D',
    color: 'text-amber-400',
    overrides: { content: { title: '3D Cube', meshPrimitive: 'cube' } },
    icon: <Box className="w-3.5 h-3.5" />,
  },
  {
    type: 'mesh-3d',
    label: 'Prism 3D',
    color: 'text-cyan-300',
    overrides: { name: '3D Prism', content: { title: 'Hex Prism', meshPrimitive: 'prism' } },
    icon: <Hexagon className="w-3.5 h-3.5" />,
  },
];

const QUICK_ADD_MODULES: Array<{
  type: LayerType;
  label: string;
  icon: React.ReactNode;
}> = [
  { type: 'flow-diagram', label: 'Flow', icon: <GitBranch className="w-3.5 h-3.5" /> },
  { type: 'metric-ring', label: 'Metric', icon: <Activity className="w-3.5 h-3.5" /> },
  { type: 'bar-chart', label: 'Chart', icon: <BarChart3 className="w-3.5 h-3.5" /> },
  { type: 'icon-node', label: 'Icon', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { type: 'visual-card', label: 'Card', icon: <Layers className="w-3.5 h-3.5" /> },
  { type: 'html-custom', label: 'HTML', icon: <Code2 className="w-3.5 h-3.5" /> },
];

const MaskShapeGlyph: React.FC<{ shape: MaskShape }> = ({ shape }) => {
  if (shape === 'circle') {
    return (
      <svg viewBox="0 0 18 18" className="w-3.5 h-3.5" fill="none">
        <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  if (shape === 'rounded') {
    return (
      <svg viewBox="0 0 18 18" className="w-3.5 h-3.5" fill="none">
        <rect x="3" y="3" width="12" height="12" rx="3.5" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  if (shape === 'diagonal') {
    return (
      <svg viewBox="0 0 18 18" className="w-3.5 h-3.5" fill="none">
        <polygon points="4,3 15,3 14,15 3,15" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 18 18" className="w-3.5 h-3.5" fill="none">
      <rect x="3" y="3" width="12" height="12" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
};

export const RightStudioPanel: React.FC<RightStudioPanelProps> = ({
  selectionMode,
  layers,
  selectedLayer,
  currentTime,
  duration,
  aspectRatio,
  maskEditMode,
  bevelSegments,
  selectedMesh3D,
  selectedSubIndex3D,
  onChangeBevelSegments,
  onChangeAspectRatio,
  onSelectLayer,
  onAddLayer,
  onToggleVisibility,
  onToggleLock,
  onMoveLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onUpdateLayer,
  onUpdateLayerMesh,
  onToggleKeyframe,
  onSetPropertyValue,
  onToggleMaskEditMode,
  onSplitLayer,
  onApplyIconToSelected,
  onOpenAiModal,
  onOpenVideoCreator,
  onOpenExportModal,
  onTriggerLoopCut,
  onTriggerExtrude,
  onTriggerInsetFace,
  onTriggerBevel,
  onTriggerSubdivide,
  onTriggerDeleteMesh,
  onResetMesh,
  onAddModifier,
  onUpdateModifier,
  onRemoveModifier,
  onMoveModifier,
  onUpdateMesh3D,
  onSelectSubIndex3D,
}) => {
  const [tab, setTab] = useState<InspectorTab>('object');
  const [transformOpen, setTransformOpen] = useState(true);
  const [modifiersOpen, setModifiersOpen] = useState(true);
  const [constraintsOpen, setConstraintsOpen] = useState(false);
  const [physicsOpen, setPhysicsOpen] = useState(false);
  const [particlesOpen, setParticlesOpen] = useState(false);
  const [addModMenuOpen, setAddModMenuOpen] = useState(false);

  const [iconQuery, setIconQuery] = useState('');
  const [icons, setIcons] = useState<IconSearchResult[]>(
    PRESET_ICONS.map((i) => ({ ...i, source: 'studio' }))
  );

  useEffect(() => {
    if (tab !== 'media') return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/icons/search?q=${encodeURIComponent(iconQuery.trim())}`
        );
        if (res.ok && !cancelled) {
          const data = (await res.json()) as { icons?: IconSearchResult[] };
          if (data.icons?.length) setIcons(data.icons);
        }
      } catch {
        // fallback
      }
    }, 240);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [iconQuery, tab]);

  const railItems: Array<{
    id: InspectorTab;
    label: string;
    testId?: string;
    icon: React.ReactNode;
  }> = [
    { id: 'render', label: 'Render Properties', icon: <Camera className="w-3.5 h-3.5" /> },
    { id: 'output', label: 'Output Properties', icon: <Printer className="w-3.5 h-3.5" /> },
    { id: 'layers', label: 'Scene Layers', testId: 'right-tab-layers', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'world', label: 'World & Stage', icon: <Globe className="w-3.5 h-3.5" /> },
    { id: 'object', label: 'Object Properties', testId: 'right-tab-edit', icon: <Box className="w-3.5 h-3.5" /> },
    { id: 'modifiers', label: 'Modifiers', testId: 'right-tab-modifiers', icon: <Wrench className="w-3.5 h-3.5" /> },
    { id: 'constraints', label: 'Constraints', icon: <Link2 className="w-3.5 h-3.5" /> },
    { id: 'physics', label: 'Physics & Keyframes', icon: <Atom className="w-3.5 h-3.5" /> },
    { id: 'particles', label: 'Mesh Topology', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'material', label: 'Material & Glow', icon: <Palette className="w-3.5 h-3.5" /> },
    { id: 'media', label: 'Icons & Media', testId: 'right-tab-media', icon: <Folder className="w-3.5 h-3.5" /> },
  ];

  const sortedLayers = [...layers].sort((a, b) => b.zIndex - a.zIndex);
  const radToDeg = (rad: number) => Math.round((rad * 180) / Math.PI);
  const degToRad = (deg: number) => (deg * Math.PI) / 180;

  const isMesh3D = selectedLayer?.type === 'mesh-3d' && !!selectedMesh3D;

  // Values bound to Object Properties Transform grid
  const locX = isMesh3D
    ? selectedMesh3D!.position[0]
    : selectedLayer
      ? Number(((selectedLayer.baseTransform.x - 50) / 10).toFixed(3))
      : 0;
  const locY = isMesh3D
    ? selectedMesh3D!.position[1]
    : selectedLayer
      ? Number(((50 - selectedLayer.baseTransform.y) / 10).toFixed(3))
      : 0;
  const locZ = isMesh3D
    ? selectedMesh3D!.position[2]
    : selectedLayer
      ? Number(((selectedLayer.spatial3D?.z ?? 0) / 100).toFixed(3))
      : 0;

  const rotX = isMesh3D
    ? radToDeg(selectedMesh3D!.rotation[0])
    : selectedLayer?.spatial3D?.rotateX ?? 0;
  const rotY = isMesh3D
    ? radToDeg(selectedMesh3D!.rotation[1])
    : selectedLayer?.spatial3D?.rotateY ?? 0;
  const rotZ = isMesh3D
    ? radToDeg(selectedMesh3D!.rotation[2])
    : selectedLayer
      ? Math.round(selectedLayer.baseTransform.rotation)
      : 0;

  const sclX = isMesh3D
    ? selectedMesh3D!.scale[0]
    : selectedLayer?.baseTransform.scale ?? 1;
  const sclY = isMesh3D
    ? selectedMesh3D!.scale[1]
    : selectedLayer?.baseTransform.scale ?? 1;
  const sclZ = isMesh3D ? selectedMesh3D!.scale[2] : 1;

  const updateLocAxis = (axisIdx: 0 | 1 | 2, val: number) => {
    if (!selectedLayer) return;
    if (isMesh3D) {
      onUpdateMesh3D(selectedLayer.id, (m) => {
        const nextPos = [...m.position] as [number, number, number];
        nextPos[axisIdx] = Number.isFinite(val) ? val : 0;
        return { ...m, position: nextPos };
      });
      return;
    }
    if (axisIdx === 0) onSetPropertyValue(selectedLayer.id, 'x', 50 + val * 10);
    else if (axisIdx === 1) onSetPropertyValue(selectedLayer.id, 'y', 50 - val * 10);
    else
      onUpdateLayer(selectedLayer.id, (p) => ({
        ...p,
        spatial3D: {
          rotateX: 0,
          rotateY: 0,
          ...(p.spatial3D || {}),
          z: val * 100,
        },
      }));
  };

  const updateRotAxis = (axisIdx: 0 | 1 | 2, deg: number) => {
    if (!selectedLayer) return;
    if (isMesh3D) {
      onUpdateMesh3D(selectedLayer.id, (m) => {
        const nextRot = [...m.rotation] as [number, number, number];
        nextRot[axisIdx] = degToRad(Number.isFinite(deg) ? deg : 0);
        return { ...m, rotation: nextRot };
      });
      return;
    }
    if (axisIdx === 0)
      onUpdateLayer(selectedLayer.id, (p) => ({
        ...p,
        spatial3D: {
          z: 0,
          rotateY: 0,
          ...(p.spatial3D || {}),
          rotateX: deg,
        },
      }));
    else if (axisIdx === 1)
      onUpdateLayer(selectedLayer.id, (p) => ({
        ...p,
        spatial3D: {
          z: 0,
          rotateX: 0,
          ...(p.spatial3D || {}),
          rotateY: deg,
        },
      }));
    else onSetPropertyValue(selectedLayer.id, 'rotation', deg);
  };

  const updateScaleAxis = (axisIdx: 0 | 1 | 2, val: number) => {
    if (!selectedLayer) return;
    const clamped = Math.max(0.1, Number.isFinite(val) ? val : 1);
    if (isMesh3D) {
      onUpdateMesh3D(selectedLayer.id, (m) => {
        const nextScl = [...m.scale] as [number, number, number];
        nextScl[axisIdx] = clamped;
        return { ...m, scale: nextScl };
      });
      return;
    }
    onSetPropertyValue(selectedLayer.id, 'scale', clamped);
  };

  const renderModifiersSection = () => {
    const activeModifiers: StudioModifier[] = selectedLayer?.modifiers || [];
    const modCatalog: Array<{ type: ModifierType; label: string; icon: React.ReactNode }> = [
      { type: 'array', label: 'Array', icon: <CopyPlus className="w-3.5 h-3.5 text-sky-400" /> },
      { type: 'bevel', label: 'Bevel', icon: <Hexagon className="w-3.5 h-3.5 text-violet-400" /> },
      { type: 'mirror', label: 'Mirror', icon: <FlipHorizontal2 className="w-3.5 h-3.5 text-emerald-400" /> },
      { type: 'solidify', label: 'Solidify', icon: <Box className="w-3.5 h-3.5 text-amber-400" /> },
      { type: 'subsurf', label: 'Subsurf', icon: <Grid2X2 className="w-3.5 h-3.5 text-cyan-400" /> },
      { type: 'wave', label: 'Wave', icon: <Waves className="w-3.5 h-3.5 text-rose-400" /> },
    ];

    return (
      <div className="space-y-1.5">
        {activeModifiers.length === 0 ? (
          <div className="py-3 text-center text-[11px] text-slate-500 border border-dashed border-[#243047] rounded-[6px]">
            No modifiers active. Click + Add.
          </div>
        ) : (
          activeModifiers.map((mod) => (
            <div
              key={mod.id}
              data-testid={`modifier-card-${mod.type}`}
              className={`rounded-[6px] border px-2.5 py-1.5 transition-colors ${
                mod.enabled
                  ? 'bg-[#101622] border-[#2D7FF9]/50'
                  : 'bg-[#101622] border-[#243047]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateModifier(mod.id, { enabled: !mod.enabled })
                  }
                  className="flex items-center gap-2 text-left flex-1 min-w-0"
                >
                  <span className="text-sky-400 shrink-0">
                    {modCatalog.find((c) => c.type === mod.type)?.icon || (
                      <Wrench className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <span className="text-[11.5px] font-medium text-slate-200 capitalize truncate">
                    {mod.type}
                  </span>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={mod.enabled ? `Disable ${mod.type}` : `Enable ${mod.type}`}
                    onClick={() =>
                      onUpdateModifier(mod.id, { enabled: !mod.enabled })
                    }
                    className={`p-1 rounded ${
                      mod.enabled ? 'text-[#2D7FF9]' : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {mod.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${mod.type}`}
                    onClick={() => onRemoveModifier(mod.id)}
                    className="p-1 rounded text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    );
  };

  const renderTopologySection = () => {
    const deleteLabel =
      selectionMode === 'vertex'
        ? 'Del Vert'
        : selectionMode === 'edge'
          ? 'Del Edge'
          : 'Del Face';
    return (
      <div className="space-y-2 pt-1">
        {isMesh3D && (
          <div className="flex items-center justify-between bg-[#0B0F17] border border-[#243047] rounded-[6px] px-2.5 py-1 text-[11px] font-mono">
            <span className="text-slate-400">
              V:{selectedMesh3D!.vertices.length} F:{selectedMesh3D!.faces.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSelectSubIndex3D(Math.max(0, selectedSubIndex3D - 1))}
                className="px-1.5 rounded bg-[#182235] text-white"
              >
                -
              </button>
              <span className="text-[#2D7FF9] tabular-nums">#{selectedSubIndex3D}</span>
              <button
                type="button"
                onClick={() => onSelectSubIndex3D(selectedSubIndex3D + 1)}
                className="px-1.5 rounded bg-[#182235] text-white"
              >
                +
              </button>
            </div>
          </div>
        )}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={onTriggerLoopCut}
            className="py-1.5 rounded-[6px] bg-[#101622] hover:bg-[#192338] border border-[#243047] text-[11px] text-amber-300"
          >
            Loop
          </button>
          <button
            type="button"
            onClick={onTriggerExtrude}
            className="py-1.5 rounded-[6px] bg-[#101622] hover:bg-[#192338] border border-[#243047] text-[11px] text-sky-300"
          >
            Extrude
          </button>
          <button
            type="button"
            onClick={onTriggerInsetFace}
            className="py-1.5 rounded-[6px] bg-[#101622] hover:bg-[#192338] border border-[#243047] text-[11px] text-cyan-300"
          >
            Inset
          </button>
          <button
            type="button"
            onClick={onTriggerBevel}
            className="py-1.5 rounded-[6px] bg-[#101622] hover:bg-[#192338] border border-[#243047] text-[11px] text-violet-300"
          >
            Bevel
          </button>
          <button
            type="button"
            onClick={onTriggerSubdivide}
            className="py-1.5 rounded-[6px] bg-[#101622] hover:bg-[#192338] border border-[#243047] text-[11px] text-emerald-300"
          >
            Subdiv
          </button>
          <button
            type="button"
            data-testid="panel-delete-mesh"
            onClick={onTriggerDeleteMesh}
            className="py-1.5 rounded-[6px] bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-[11px] text-rose-300"
          >
            {deleteLabel}
          </button>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] text-slate-400">Bevel Segs</span>
          <input
            type="range"
            aria-label="Bevel Segments"
            data-testid="slider-bevel-segments"
            min={1}
            max={4}
            step={1}
            value={bevelSegments}
            onChange={(e) => onChangeBevelSegments(Number(e.target.value))}
            className="flex-1 h-1.5 bg-[#0B0F17] rounded-lg accent-[#2D7FF9]"
          />
          <button
            type="button"
            onClick={onResetMesh}
            title="Reset Mesh"
            className="p-1 rounded bg-[#101622] border border-[#243047] text-slate-300 hover:text-white"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  };

  const tabTitles: Record<InspectorTab, string> = {
    render: 'Render Properties',
    output: 'Output & Export',
    layers: 'Scene Layers',
    world: 'World & Stage',
    object: 'Object Properties',
    modifiers: 'Modifiers Stack',
    constraints: 'Parent & Constraints',
    physics: 'Transform & Physics',
    particles: 'Mesh Topology',
    material: 'Material & Glow',
    media: 'Icons & Media',
  };

  return (
    <aside
      aria-label="Object Properties and Studio Inspector"
      className="w-full lg:w-[310px] shrink-0 bg-[#141B29] border border-[#243047] rounded-[8px] flex min-h-0 overflow-hidden"
    >
      {/* Left-Edge Vertical 11-Icon Property Rail */}
      <div className="w-[36px] shrink-0 bg-[#101622] border-r border-[#243047] py-1.5 flex flex-col items-center gap-1 overflow-y-auto">
        {railItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={item.label}
              data-testid={item.testId}
              onClick={() => setTab(item.id)}
              className={`w-[28px] h-[28px] rounded-[6px] flex items-center justify-center transition-colors shrink-0 ${
                active
                  ? 'bg-[#2563EB] text-white shadow-[0_2px_8px_rgba(37,99,235,0.45)]'
                  : 'text-slate-400 hover:text-white hover:bg-[#192338]'
              }`}
            >
              {item.icon}
            </button>
          );
        })}
      </div>

      {/* Main Inspector Body */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0">
        {/* Header */}
        <div className="h-[36px] shrink-0 px-3 border-b border-[#243047] flex items-center justify-between">
          <h2 className="text-[12.5px] font-semibold text-slate-100">
            {tabTitles[tab]}
          </h2>
          {selectedLayer && (
            <span className="text-[10px] font-mono text-slate-400">
              {selectedLayer.type}
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* DEFAULT OBJECT PROPERTIES TAB (PIXEL-MATCHED TO REFERENCE) */}
          {tab === 'object' && (
            <div className="divide-y divide-[#1E293D]">
              {/* Selected Object Name Box */}
              <div className="px-3 py-2 flex items-center justify-between gap-2 bg-[#111725]">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="w-5 h-5 rounded bg-[#1E2B42] border border-[#2D4063] flex items-center justify-center shrink-0">
                    <Box className="w-3 h-3 text-[#60A5FA]" />
                  </span>
                  <input
                    id="inspector-layer-name"
                    aria-label="Active Object Name"
                    type="text"
                    value={selectedLayer?.name || 'Cube.001'}
                    disabled={!selectedLayer}
                    onChange={(e) => {
                      if (!selectedLayer) return;
                      const nextName = e.target.value;
                      onUpdateLayer(selectedLayer.id, (p) => ({
                        ...p,
                        name: nextName,
                      }));
                      if (isMesh3D) {
                        onUpdateMesh3D(selectedLayer.id, (m) => ({
                          ...m,
                          name: nextName,
                        }));
                      }
                    }}
                    className="w-full bg-transparent text-[12px] font-medium text-slate-100 focus:outline-none focus:bg-[#0B0F17] px-1 rounded"
                  />
                </div>
                {selectedLayer && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Duplicate Object"
                      onClick={() => onDuplicateLayer(selectedLayer.id)}
                      className="p-1 rounded text-slate-400 hover:text-white hover:bg-[#1E293E]"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Delete Object"
                      onClick={() => onDeleteLayer(selectedLayer.id)}
                      className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              {/* Transform Collapsible Section */}
              <div className="px-3 py-2.5 space-y-2">
                <button
                  type="button"
                  onClick={() => setTransformOpen((v) => !v)}
                  className="w-full flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-200 hover:text-white"
                >
                  {transformOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>Transform</span>
                </button>

                {transformOpen && (
                  <div className="space-y-1.5 text-[11px]">
                    {/* Location Row */}
                    <div className="grid grid-cols-[48px_1fr_1fr_1fr] items-center gap-1">
                      <span className="text-slate-400">Location</span>
                      {(
                        [
                          { label: 'X', val: locX, idx: 0 as const },
                          { label: 'Y', val: locY, idx: 1 as const },
                          { label: 'Z', val: locZ, idx: 2 as const },
                        ]
                      ).map((ax) => (
                        <label
                          key={ax.label}
                          className="flex items-center gap-1 bg-[#0B0F17] border border-[#243047] rounded-[5px] px-1.5 py-0.5"
                        >
                          <span className="text-[9.5px] text-slate-500">
                            {ax.label}
                          </span>
                          <input
                            type="number"
                            step={0.1}
                            value={Number.isInteger(ax.val) ? ax.val.toFixed(3) : Number(ax.val.toFixed(3))}
                            onChange={(e) =>
                              updateLocAxis(ax.idx, Number(e.target.value))
                            }
                            className="w-full min-w-0 bg-transparent text-right font-mono text-[10.5px] text-slate-100 focus:outline-none tabular-nums"
                          />
                        </label>
                      ))}
                    </div>

                    {/* Rotation Row */}
                    <div className="grid grid-cols-[48px_1fr_1fr_1fr] items-center gap-1">
                      <span className="text-slate-400">Rotation</span>
                      {(
                        [
                          { label: 'X', val: rotX, idx: 0 as const },
                          { label: 'Y', val: rotY, idx: 1 as const },
                          { label: 'Z', val: rotZ, idx: 2 as const },
                        ]
                      ).map((ax) => (
                        <label
                          key={ax.label}
                          className="flex items-center gap-1 bg-[#0B0F17] border border-[#243047] rounded-[5px] px-1.5 py-0.5"
                        >
                          <span className="text-[9.5px] text-slate-500">
                            {ax.label}
                          </span>
                          <input
                            type="number"
                            step={5}
                            value={ax.val}
                            onChange={(e) =>
                              updateRotAxis(ax.idx, Number(e.target.value))
                            }
                            className="w-full min-w-0 bg-transparent text-right font-mono text-[10.5px] text-slate-100 focus:outline-none tabular-nums"
                          />
                          <span className="text-[9px] text-slate-500 shrink-0">°</span>
                        </label>
                      ))}
                    </div>

                    {/* Scale Row */}
                    <div className="grid grid-cols-[48px_1fr_1fr_1fr] items-center gap-1">
                      <span className="text-slate-400">Scale</span>
                      {(
                        [
                          { label: 'X', val: sclX, idx: 0 as const },
                          { label: 'Y', val: sclY, idx: 1 as const },
                          { label: 'Z', val: sclZ, idx: 2 as const },
                        ]
                      ).map((ax) => (
                        <label
                          key={ax.label}
                          className="flex items-center gap-1 bg-[#0B0F17] border border-[#243047] rounded-[5px] px-1.5 py-0.5"
                        >
                          <span className="text-[9.5px] text-slate-500">
                            {ax.label}
                          </span>
                          <input
                            type="number"
                            step={0.1}
                            min={0.1}
                            value={Number.isInteger(ax.val) ? ax.val.toFixed(3) : Number(ax.val.toFixed(3))}
                            onChange={(e) =>
                              updateScaleAxis(ax.idx, Number(e.target.value))
                            }
                            className="w-full min-w-0 bg-transparent text-right font-mono text-[10.5px] text-slate-100 focus:outline-none tabular-nums"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Modifiers Collapsible Section with + Add Cobalt CTA */}
              <div className="px-3 py-2.5 space-y-2 relative">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setModifiersOpen((v) => !v)}
                    className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-200 hover:text-white"
                  >
                    {modifiersOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    )}
                    <span>Modifiers</span>
                  </button>
                  <button
                    type="button"
                    data-testid="object-add-modifier-btn"
                    onClick={() => setAddModMenuOpen((v) => !v)}
                    className="px-2.5 py-0.5 rounded-[5px] bg-[#2563EB] hover:bg-[#3B82F6] text-[10.5px] font-semibold text-white transition-colors"
                  >
                    + Add
                  </button>
                </div>

                {addModMenuOpen && (
                  <div className="grid grid-cols-3 gap-1 p-1.5 rounded-[6px] bg-[#0B0F17] border border-[#243047]">
                    {(
                      ['array', 'bevel', 'mirror', 'solidify', 'subsurf', 'wave'] as ModifierType[]
                    ).map((mType) => (
                      <button
                        key={mType}
                        type="button"
                        onClick={() => {
                          onAddModifier(mType);
                          setAddModMenuOpen(false);
                          setModifiersOpen(true);
                        }}
                        className="py-1 rounded text-[10.5px] capitalize bg-[#141B29] hover:bg-[#2563EB] text-slate-200 hover:text-white transition-colors"
                      >
                        {mType}
                      </button>
                    ))}
                  </div>
                )}

                {modifiersOpen && renderModifiersSection()}
              </div>

              {/* Constraints Collapsible Row */}
              <div className="px-3 py-2">
                <button
                  type="button"
                  onClick={() => setConstraintsOpen((v) => !v)}
                  className="w-full flex items-center justify-between text-[11.5px] font-medium text-slate-300 hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <Link2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>Constraints</span>
                  </span>
                  <ChevronRight
                    className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                      constraintsOpen ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                {constraintsOpen && selectedLayer && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-[10.5px] text-slate-400">Parent</span>
                    <select
                      aria-label="Parent Layer or Null Object"
                      data-testid="parent-layer-select"
                      value={selectedLayer.parentId || ''}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, (prev) => ({
                          ...prev,
                          parentId: e.target.value || null,
                        }))
                      }
                      className="flex-1 px-2 py-1 text-[11px] bg-[#0B0F17] border border-[#243047] rounded-[5px] text-slate-200"
                    >
                      <option value="">None (World Root)</option>
                      {layers
                        .filter((l) => l.id !== selectedLayer.id)
                        .map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.name}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Physics Collapsible Row */}
              <div className="px-3 py-2">
                <button
                  type="button"
                  onClick={() => setPhysicsOpen((v) => !v)}
                  className="w-full flex items-center justify-between text-[11.5px] font-medium text-slate-300 hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <Atom className="w-3.5 h-3.5 text-slate-400" />
                    <span>Physics</span>
                  </span>
                  <ChevronRight
                    className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                      physicsOpen ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                {physicsOpen && selectedLayer && (
                  <div className="mt-2 space-y-1.5">
                    {(['x', 'y', 'scale', 'rotation', 'opacity'] as AnimatableProperty[]).map(
                      (prop) => {
                        const meta = PROPERTY_META[prop];
                        const val = interpolateProperty(
                          selectedLayer.keyframes[prop],
                          selectedLayer.baseTransform[prop],
                          currentTime
                        );
                        const hasKf = hasKeyframeNear(
                          selectedLayer.keyframes[prop],
                          currentTime
                        );
                        return (
                          <div key={prop} className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onToggleKeyframe(selectedLayer.id, prop, val)
                              }
                              className={hasKf ? 'text-[#2D7FF9]' : 'text-slate-500'}
                            >
                              <Diamond className="w-3 h-3" fill={hasKf ? 'currentColor' : 'none'} />
                            </button>
                            <span className="w-10 text-[10px] text-slate-400">
                              {meta.label}
                            </span>
                            <input
                              type="range"
                              min={meta.min}
                              max={meta.max}
                              step={meta.step}
                              value={val}
                              onChange={(e) =>
                                onSetPropertyValue(
                                  selectedLayer.id,
                                  prop,
                                  Number(e.target.value)
                                )
                              }
                              className="flex-1 h-1.5 bg-[#0B0F17] rounded accent-[#2D7FF9]"
                            />
                          </div>
                        );
                      }
                    )}
                  </div>
                )}
              </div>

              {/* Particles / Mesh Topology Collapsible Row */}
              <div className="px-3 py-2">
                <button
                  type="button"
                  onClick={() => setParticlesOpen((v) => !v)}
                  className="w-full flex items-center justify-between text-[11.5px] font-medium text-slate-300 hover:text-white"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                    <span>Particles &amp; Mesh</span>
                  </span>
                  <ChevronRight
                    className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                      particlesOpen ? 'rotate-90' : ''
                    }`}
                  />
                </button>
                {particlesOpen && selectedLayer && renderTopologySection()}
              </div>
            </div>
          )}

          {/* SCENE LAYERS TAB */}
          {tab === 'layers' && (
            <div className="p-2.5 space-y-2.5">
              <div className="grid grid-cols-4 gap-1">
                {QUICK_ADD_SHAPES_AND_3D.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    data-testid={`add-el-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
                    onClick={() => onAddLayer(item.type, item.overrides)}
                    className="flex flex-col items-center gap-0.5 py-1.5 rounded-[6px] bg-[#101622] hover:bg-[#192338] border border-[#243047] text-[10px] text-slate-200"
                  >
                    <span className={item.color}>{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onOpenVideoCreator}
                  className="flex flex-col items-center gap-0.5 py-1.5 rounded-[6px] bg-[#101622] hover:bg-[#192338] border border-[#243047] text-[10px] text-sky-300"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Video</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAiModal}
                  className="flex flex-col items-center gap-0.5 py-1.5 rounded-[6px] bg-[#101622] hover:bg-[#192338] border border-[#243047] text-[10px] text-[#2D7FF9]"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>AI</span>
                </button>
                {QUICK_ADD_MODULES.map((m) => (
                  <button
                    key={m.type}
                    type="button"
                    onClick={() => onAddLayer(m.type)}
                    className="flex flex-col items-center gap-0.5 py-1.5 rounded-[6px] bg-[#101622] hover:bg-[#192338] border border-[#243047] text-[10px] text-slate-300"
                  >
                    <span className="text-[#2D7FF9]">{m.icon}</span>
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                {sortedLayers.map((layer) => {
                  const isSel = layer.id === selectedLayer?.id;
                  return (
                    <div
                      key={layer.id}
                      className={`rounded-[6px] border px-2 py-1.5 flex items-center gap-2 ${
                        isSel
                          ? 'bg-[#19243A] border-[#2D7FF9]'
                          : 'bg-[#101622] border-[#243047]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectLayer(layer.id)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div className="text-[11.5px] font-medium text-slate-100 truncate">
                          {layer.name}
                        </div>
                        <div className="text-[9.5px] font-mono text-slate-400">
                          {formatTimecode(layer.startTime).slice(3)}–
                          {formatTimecode(layer.endTime).slice(3)}
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
                        onClick={() => onToggleVisibility(layer.id)}
                        className="p-1 text-slate-400 hover:text-white"
                      >
                        {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-slate-600" />}
                      </button>
                      <button
                        type="button"
                        aria-label={layer.locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`}
                        onClick={() => onToggleLock(layer.id)}
                        className="p-1 text-slate-400 hover:text-white"
                      >
                        {layer.locked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${layer.name}`}
                        onClick={() => onDeleteLayer(layer.id)}
                        className="p-1 text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* FULL MODIFIERS TAB */}
          {tab === 'modifiers' && (
            <div className="p-3 space-y-3">
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  ['array', 'bevel', 'mirror', 'solidify', 'subsurf', 'wave'] as ModifierType[]
                ).map((mType) => (
                  <button
                    key={mType}
                    type="button"
                    data-testid={`add-mod-${mType}`}
                    onClick={() => onAddModifier(mType)}
                    disabled={!selectedLayer}
                    className="py-1.5 rounded-[6px] bg-[#101622] hover:bg-[#2563EB] border border-[#243047] text-[11px] capitalize text-slate-200 hover:text-white transition-colors"
                  >
                    +{mType}
                  </button>
                ))}
              </div>
              {(selectedLayer?.modifiers || []).map((mod) => (
                <div
                  key={mod.id}
                  data-testid={`modifier-card-${mod.type}`}
                  className="p-2.5 rounded-[6px] bg-[#101622] border border-[#243047] space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase text-white">
                      {mod.type}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onMoveModifier(mod.id, 'up')}
                        className="p-0.5 text-slate-400 hover:text-white"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveModifier(mod.id, 'down')}
                        className="p-0.5 text-slate-400 hover:text-white"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateModifier(mod.id, { enabled: !mod.enabled })}
                        className={`p-0.5 ${mod.enabled ? 'text-[#2D7FF9]' : 'text-slate-500'}`}
                      >
                        {mod.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveModifier(mod.id)}
                        className="p-0.5 text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {mod.type === 'array' && (
                    <div className="flex items-center gap-2 text-[10.5px]">
                      <span className="text-slate-400 w-10">Count</span>
                      <input
                        type="range"
                        min={2}
                        max={8}
                        value={mod.count ?? 3}
                        onChange={(e) =>
                          onUpdateModifier(mod.id, { count: Number(e.target.value) })
                        }
                        className="flex-1 h-1.5 bg-[#0B0F17] accent-[#2D7FF9]"
                      />
                      <span className="font-mono text-white w-4 text-right">
                        {mod.count ?? 3}
                      </span>
                    </div>
                  )}
                  {mod.type === 'bevel' && (
                    <div className="flex items-center gap-2 text-[10.5px]">
                      <span className="text-slate-400 w-10">Amt</span>
                      <input
                        type="range"
                        min={0.04}
                        max={0.35}
                        step={0.02}
                        value={mod.amount ?? 0.14}
                        onChange={(e) =>
                          onUpdateModifier(mod.id, { amount: Number(e.target.value) })
                        }
                        className="flex-1 h-1.5 bg-[#0B0F17] accent-[#2D7FF9]"
                      />
                      <span className="font-mono text-white w-8 text-right">
                        {(mod.amount ?? 0.14).toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* MESH TOPOLOGY TAB */}
          {tab === 'particles' && (
            <div className="p-3 space-y-3">
              {selectedLayer ? renderTopologySection() : <div className="text-xs text-slate-400">Select an object</div>}
            </div>
          )}

          {/* MATERIAL, GLOW & MASK TAB */}
          {tab === 'material' && selectedLayer && (
            <div className="p-3 space-y-3">
              {isMesh3D ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    {ACCENT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          onUpdateMesh3D(selectedLayer.id, (m) => ({ ...m, color: hex }))
                        }
                        className={`w-6 h-6 rounded border ${
                          selectedMesh3D!.color === hex ? 'border-white scale-110' : 'border-[#243047]'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-[10.5px]">
                    <span className="w-12 text-slate-400">Metal</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={selectedMesh3D!.metalness}
                      onChange={(e) =>
                        onUpdateMesh3D(selectedLayer.id, (m) => ({
                          ...m,
                          metalness: Number(e.target.value),
                        }))
                      }
                      className="flex-1 h-1.5 bg-[#0B0F17] accent-[#2D7FF9]"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-[10.5px]">
                    <span className="w-12 text-slate-400">Rough</span>
                    <input
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.05}
                      value={selectedMesh3D!.roughness}
                      onChange={(e) =>
                        onUpdateMesh3D(selectedLayer.id, (m) => ({
                          ...m,
                          roughness: Number(e.target.value),
                        }))
                      }
                      className="flex-1 h-1.5 bg-[#0B0F17] accent-[#2D7FF9]"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-1">
                    <select
                      aria-label="Card Surface"
                      value={selectedLayer.style.cardEffect}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, (p) => ({
                          ...p,
                          style: { ...p.style, cardEffect: e.target.value as CardEffect },
                        }))
                      }
                      className="px-1.5 py-1 text-[10.5px] bg-[#0B0F17] border border-[#243047] rounded text-white"
                    >
                      {CARD_EFFECTS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Hover Effect"
                      value={selectedLayer.style.hoverEffect}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, (p) => ({
                          ...p,
                          style: { ...p.style, hoverEffect: e.target.value as HoverEffect },
                        }))
                      }
                      className="px-1.5 py-1 text-[10.5px] bg-[#0B0F17] border border-[#243047] rounded text-white"
                    >
                      {HOVER_EFFECTS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Entry Transition"
                      value={selectedLayer.style.transitionEffect}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, (p) => ({
                          ...p,
                          style: {
                            ...p.style,
                            transitionEffect: e.target.value as TransitionEffect,
                          },
                        }))
                      }
                      className="px-1.5 py-1 text-[10.5px] bg-[#0B0F17] border border-[#243047] rounded text-white"
                    >
                      {TRANSITION_EFFECTS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2 text-[10.5px]">
                    <span className="w-10 text-slate-400">Glow</span>
                    <input
                      type="range"
                      data-testid="slider-glow-intensity"
                      min={0}
                      max={100}
                      value={selectedLayer.style.glowIntensity ?? 0}
                      onChange={(e) =>
                        onUpdateLayer(selectedLayer.id, (p) => ({
                          ...p,
                          style: { ...p.style, glowIntensity: Number(e.target.value) },
                        }))
                      }
                      className="flex-1 h-1.5 bg-[#0B0F17] accent-[#2D7FF9]"
                    />
                  </div>
                  {(() => {
                    const mask: LayerMask = selectedLayer.mask ?? DEFAULT_LAYER_MASK;
                    const updateMask = (patch: Partial<LayerMask>) =>
                      onUpdateLayer(selectedLayer.id, (p) => ({
                        ...p,
                        mask: { ...(p.mask ?? DEFAULT_LAYER_MASK), ...patch },
                      }));
                    return (
                      <div className="pt-2 border-t border-[#243047] space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                            <SquareDashedBottom className="w-3.5 h-3.5 text-[#2D7FF9]" />
                            <span>Mask</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => updateMask({ enabled: !mask.enabled })}
                            className={`px-2 py-0.5 rounded text-[10.5px] border ${
                              mask.enabled
                                ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                                : 'bg-[#0B0F17] border-[#243047] text-slate-400'
                            }`}
                          >
                            {mask.enabled ? 'Enabled' : 'Enable'}
                          </button>
                        </div>
                        {mask.enabled && (
                          <div className="flex items-center gap-1.5">
                            {(['rect', 'rounded', 'circle', 'diagonal'] as MaskShape[]).map(
                              (s) => (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={() => updateMask({ shape: s })}
                                  className={`p-1 rounded ${
                                    mask.shape === s
                                      ? 'bg-[#2563EB] text-white'
                                      : 'bg-[#0B0F17] text-slate-400'
                                  }`}
                                >
                                  <MaskShapeGlyph shape={s} />
                                </button>
                              )
                            )}
                            <button
                              type="button"
                              onClick={onToggleMaskEditMode}
                              className="flex-1 py-1 text-[10.5px] rounded bg-[#101622] border border-[#243047] text-slate-200"
                            >
                              {maskEditMode ? 'Done' : 'Resize'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          {/* MEDIA / ICONS TAB */}
          {tab === 'media' && (
            <div className="p-2.5 space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  id="icon-search-input"
                  type="text"
                  value={iconQuery}
                  onChange={(e) => setIconQuery(e.target.value)}
                  placeholder="Search icons..."
                  className="w-full pl-8 pr-2 py-1.5 text-[11.5px] bg-[#0B0F17] border border-[#243047] rounded-[6px] text-white"
                />
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {icons.slice(0, 16).map((ic) => (
                  <button
                    key={ic.id}
                    type="button"
                    title={ic.label}
                    onClick={() => {
                      if (selectedLayer) onApplyIconToSelected(ic.id, ic.svg);
                      else
                        onAddLayer('icon-node', {
                          name: ic.label,
                          content: { title: ic.label, iconName: ic.id, iconSvg: ic.svg },
                        });
                    }}
                    className="aspect-square rounded-[6px] bg-[#101622] hover:bg-[#192338] border border-[#243047] flex items-center justify-center text-slate-200 hover:text-[#2D7FF9]"
                  >
                    <span
                      className="w-5 h-5 block [&>svg]:w-full [&>svg]:h-full"
                      dangerouslySetInnerHTML={{ __html: ic.svg || getIconSvg(ic.id) }}
                    />
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {STUDIO_MEDIA_ASSETS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() =>
                      onAddLayer('media-frame', {
                        name: a.label,
                        content: { title: a.label, imageUrl: a.url },
                      })
                    }
                    className="rounded-[6px] overflow-hidden border border-[#243047] hover:border-[#2D7FF9]"
                  >
                    <img src={a.url} alt={a.label} className="w-full h-14 object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* RENDER / OUTPUT / WORLD / CONSTRAINTS / PHYSICS */}
          {(tab === 'render' || tab === 'output' || tab === 'world') && (
            <div className="p-3 space-y-3 text-[11.5px]">
              <div className="space-y-1.5">
                <div className="text-slate-300 font-semibold">Canvas Ratio</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['16:9', '9:16', '1:1'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      data-testid={`aspect-${r}`}
                      onClick={() => onChangeAspectRatio(r)}
                      className={`py-1.5 rounded-[6px] border font-mono ${
                        aspectRatio === r
                          ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                          : 'bg-[#101622] border-[#243047] text-slate-300'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenExportModal}
                className="w-full py-2 rounded-[6px] bg-[#2D7FF9] hover:bg-[#3B8BFF] text-white font-semibold"
              >
                Export Standalone HTML
              </button>
              {selectedLayer?.type === 'video-clip' && (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLayer(selectedLayer.id, (p) => ({
                        ...p,
                        content: { ...p.content, muted: !p.content.muted },
                      }))
                    }
                    className="py-1.5 rounded bg-[#101622] border border-[#243047] text-slate-200 flex items-center justify-center gap-1"
                  >
                    {selectedLayer.content.muted !== false ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#2D7FF9]" />
                    )}
                    <span>Audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSplitLayer(selectedLayer.id)}
                    className="py-1.5 rounded bg-[#101622] border border-[#243047] text-slate-200 flex items-center justify-center gap-1"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Split</span>
                  </button>
                </div>
              )}
              <div className="text-[10.5px] font-mono text-slate-400">
                Duration: {duration.toFixed(1)}s · Playhead: {currentTime.toFixed(2)}s
              </div>
            </div>
          )}

          {(tab === 'constraints' || tab === 'physics') && selectedLayer && (
            <div className="p-3 space-y-2.5 text-[11.5px]">
              <div className="text-slate-300 font-semibold">
                {tab === 'constraints' ? 'Parent Linking' : 'Keyframe Curves'}
              </div>
              <select
                aria-label="Parent Layer"
                value={selectedLayer.parentId || ''}
                onChange={(e) =>
                  onUpdateLayer(selectedLayer.id, (prev) => ({
                    ...prev,
                    parentId: e.target.value || null,
                  }))
                }
                className="w-full px-2 py-1.5 bg-[#0B0F17] border border-[#243047] rounded-[6px] text-slate-200"
              >
                <option value="">None (World Root)</option>
                {layers
                  .filter((l) => l.id !== selectedLayer.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
