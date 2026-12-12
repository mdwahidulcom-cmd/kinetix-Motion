import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  Camera,
  ChevronDown,
  CopyPlus,
  Diamond,
  FlipHorizontal2,
  Grid2X2,
  Image as ImageIcon,
  Layers,
  MousePointer,
  Move,
  Pause,
  Play,
  Repeat,
  RotateCw,
  Scaling,
  Scissors,
  Sliders,
  Sparkles,
  SquareStack,
  Type,
  Volume2,
  Waves,
} from 'lucide-react';
import type {
  AnimatableProperty,
  EasingType,
  EditorTool,
  Keyframe,
  LayerType,
  ModifierType,
  MotionLayer,
  MotionProject,
} from '../engine/types';
import {
  EASING_PRESETS,
  PROPERTY_META,
  samplePropertyCurve,
} from '../engine/interpolation';

interface TimelineDockProps {
  project: MotionProject;
  currentTime: number;
  isPlaying: boolean;
  loop: boolean;
  playbackSpeed: number;
  selectedLayerId: string | null;
  activeTool: EditorTool;
  onChangeTool: (tool: EditorTool) => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onToggleLoop: () => void;
  onChangeSpeed: (speed: number) => void;
  onSelectLayer: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onUpdateLayerTiming: (id: string, startTime: number, endTime: number) => void;
  onMoveKeyframeTime: (
    layerId: string,
    prop: AnimatableProperty,
    kfId: string,
    newTime: number
  ) => void;
  onUpdateKeyframeFull: (
    layerId: string,
    prop: AnimatableProperty,
    kfId: string,
    patch: Partial<Keyframe>
  ) => void;
  onAddAllKeyframesAtPlayhead: (layerId: string) => void;
  height: number;
  onChangeHeight: (height: number) => void;
  onCloseTimeline: () => void;
  onSplitLayer: (layerId: string) => void;
  onTriggerExtrude: () => void;
  onTriggerDeleteMesh: () => void;
  onAddModifier: (type: ModifierType) => void;
}

type LeftTimelineTab = 'Timeline' | 'Dope Sheet' | 'Graph Editor' | 'Audio Editor';

const TimelineTrackGlyph: React.FC<{ type: LayerType; name: string }> = ({
  type,
  name,
}) => {
  if (type === 'camera-3d')
    return <Camera className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
  if (type === 'visual-card' || name === 'Text')
    return <Type className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
  if (type === 'media-frame')
    return <ImageIcon className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
  if (type === 'mesh-3d')
    return <Box className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
  if (type === 'shape-ring' || name === 'Effects')
    return <Sparkles className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
  if (name === 'Audio' || type === 'icon-node')
    return <Volume2 className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
  return <Layers className="w-3.5 h-3.5 text-slate-300 shrink-0" />;
};

export const TimelineDock: React.FC<TimelineDockProps> = ({
  project,
  currentTime,
  isPlaying,
  loop,
  selectedLayerId,
  activeTool,
  onChangeTool,
  onTogglePlay,
  onSeek,
  onToggleLoop,
  onSelectLayer,
  onUpdateLayerTiming,
  onMoveKeyframeTime,
  onUpdateKeyframeFull,
  onAddAllKeyframesAtPlayhead,
  height,
  onChangeHeight,
  onSplitLayer,
  onTriggerExtrude,
  onTriggerDeleteMesh,
  onAddModifier,
}) => {
  const [leftTab, setLeftTab] = useState<LeftTimelineTab>('Timeline');
  const [graphEasing, setGraphEasing] = useState<EasingType>('easeInOut');
  const [graphProp, setGraphProp] = useState<AnimatableProperty>('x');
  const [selectedKfId, setSelectedKfId] = useState<string | null>(null);
  const dockRef = useRef<HTMLElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const graphSvgRef = useRef<SVGSVGElement>(null);

  const selectedLayer: MotionLayer | null =
    project.layers.find((l) => l.id === selectedLayerId) ??
    project.layers[0] ??
    null;

  const startWindowPointerDrag = (
    e: React.PointerEvent,
    onMove: (ev: PointerEvent) => void
  ) => {
    let active = true;
    const cleanup = () => {
      if (!active) return;
      active = false;
      window.removeEventListener('pointermove', handleMove, true);
      window.removeEventListener('pointerup', cleanup, true);
      window.removeEventListener('mouseup', cleanup, true);
      window.removeEventListener('pointercancel', cleanup, true);
      window.removeEventListener('blur', cleanup);
    };
    const handleMove = (ev: PointerEvent) => {
      if (!active) return;
      if (ev.pointerType === 'mouse' && (ev.buttons & 1) === 0) {
        cleanup();
        return;
      }
      onMove(ev);
    };
    window.addEventListener('pointermove', handleMove, true);
    window.addEventListener('pointerup', cleanup, true);
    window.addEventListener('mouseup', cleanup, true);
    window.addEventListener('pointercancel', cleanup, true);
    window.addEventListener('blur', cleanup);
  };

  const seekFromClientX = (clientX: number, container: HTMLElement | null) => {
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeek(Math.round(ratio * project.duration * 100) / 100);
  };

  const handleRulerPointerDown = (e: React.PointerEvent) => {
    seekFromClientX(e.clientX, rulerRef.current);
    startWindowPointerDrag(e, (ev) => seekFromClientX(ev.clientX, rulerRef.current));
  };

  const startBarDrag = (
    e: React.PointerEvent,
    layer: MotionLayer,
    mode: 'move' | 'left' | 'right'
  ) => {
    e.stopPropagation();
    onSelectLayer(layer.id);
    const trackEl = rulerRef.current;
    if (!trackEl) return;
    const trackWidth = trackEl.getBoundingClientRect().width;
    const startX = e.clientX;
    const origStart = layer.startTime;
    const origEnd = layer.endTime;

    startWindowPointerDrag(e, (ev) => {
      const dt = ((ev.clientX - startX) / trackWidth) * project.duration;
      if (mode === 'move') {
        const len = origEnd - origStart;
        const nextStart = Math.max(
          0,
          Math.min(project.duration - len, origStart + dt)
        );
        onUpdateLayerTiming(
          layer.id,
          Math.round(nextStart * 100) / 100,
          Math.round((nextStart + len) * 100) / 100
        );
      } else if (mode === 'left') {
        const nextStart = Math.max(0, Math.min(origEnd - 0.3, origStart + dt));
        onUpdateLayerTiming(
          layer.id,
          Math.round(nextStart * 100) / 100,
          origEnd
        );
      } else {
        const nextEnd = Math.min(
          project.duration,
          Math.max(origStart + 0.3, origEnd + dt)
        );
        onUpdateLayerTiming(
          layer.id,
          origStart,
          Math.round(nextEnd * 100) / 100
        );
      }
    });
  };

  const playheadPct = Math.max(
    0,
    Math.min(100, (currentTime / Math.max(0.1, project.duration)) * 100)
  );

  const handleResizePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const startHeight = dockRef.current?.getBoundingClientRect().height || height;

    startWindowPointerDrag(e, (ev) => {
      const delta = startY - ev.clientY;
      const next = Math.max(44, Math.min(480, Math.round(startHeight + delta)));
      onChangeHeight(next);
    });
  };

  // Curves for middle Graph Editor panel
  const propKeyframes = useMemo(() => {
    if (!selectedLayer) return [];
    return [...(selectedLayer.keyframes[graphProp] || [])].sort(
      (a, b) => a.time - b.time
    );
  }, [selectedLayer, graphProp]);

  const activeKf: Keyframe | null =
    propKeyframes.find((k) => k.id === selectedKfId) ??
    propKeyframes[0] ??
    null;

  const curveSamples = useMemo(() => {
    if (!selectedLayer) return [];
    return samplePropertyCurve(
      selectedLayer.keyframes[graphProp],
      selectedLayer.baseTransform[graphProp],
      project.duration,
      64
    );
  }, [selectedLayer, graphProp, project.duration]);

  const propMeta = PROPERTY_META[graphProp];

  const handleGraphKfDrag = (e: React.PointerEvent, kf: Keyframe) => {
    e.stopPropagation();
    if (!selectedLayer || !graphSvgRef.current) return;
    setSelectedKfId(kf.id);
    const rect = graphSvgRef.current.getBoundingClientRect();

    startWindowPointerDrag(e, (ev) => {
      const rx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const ry = Math.max(
        0,
        Math.min(1, 1 - (ev.clientY - rect.top) / rect.height)
      );
      const nextTime = Math.round(rx * project.duration * 100) / 100;
      const nextVal =
        Math.round(
          (propMeta.min + ry * (propMeta.max - propMeta.min)) * 100
        ) / 100;
      onUpdateKeyframeFull(selectedLayer.id, graphProp, kf.id, {
        time: nextTime,
        value: nextVal,
      });
    });
  };

  const quickTools = [
    {
      id: 'extrude',
      label: 'Extrude',
      icon: <Box className="w-3.5 h-3.5 text-[#60A5FA]" />,
      onClick: onTriggerExtrude,
    },
    {
      id: 'array',
      label: 'Array',
      icon: <CopyPlus className="w-3.5 h-3.5 text-[#60A5FA]" />,
      onClick: () => onAddModifier('array'),
    },
    {
      id: 'boolean',
      label: 'Boolean',
      icon: <SquareStack className="w-3.5 h-3.5 text-[#60A5FA]" />,
      onClick: onTriggerDeleteMesh,
    },
    {
      id: 'mirror',
      label: 'Mirror',
      icon: <FlipHorizontal2 className="w-3.5 h-3.5 text-[#60A5FA]" />,
      onClick: () => onAddModifier('mirror'),
    },
    {
      id: 'solidify',
      label: 'Solidify',
      icon: <Layers className="w-3.5 h-3.5 text-[#60A5FA]" />,
      onClick: () => onAddModifier('solidify'),
    },
    {
      id: 'displace',
      label: 'Displace',
      icon: <Waves className="w-3.5 h-3.5 text-[#60A5FA]" />,
      onClick: () => onAddModifier('wave'),
    },
  ];

  // Order tracks cleanly (Camera, Text, Image, Cube.001, Effects, Audio when present)
  const orderedLayers = [...project.layers].sort((a, b) => b.zIndex - a.zIndex);

  return (
    <section
      ref={dockRef}
      aria-label="Timeline, Graph Editor, and Quick Tools Dock"
      data-testid="timeline-dock"
      style={{ height: `${height}px` }}
      className="relative shrink-0 flex flex-col overflow-hidden px-1.5 pb-1"
    >
      {/* Top Drag-Resize Handle */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize timeline panel"
        data-testid="timeline-resize-handle"
        onPointerDown={handleResizePointerDown}
        onDoubleClick={() => onChangeHeight(height <= 76 ? 245 : 44)}
        className="h-2 w-full cursor-ns-resize touch-none select-none flex items-center justify-center shrink-0 hover:bg-[#2D7FF9]/25 transition-colors rounded"
      >
        <div className="w-14 h-0.5 rounded-full bg-[#334155]" />
      </div>

      {/* 3-Column Bottom Grid */}
      {height > 76 && (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-1.5 overflow-hidden">
          {/* LEFT COLUMN (~54% -> 6 cols / or 7 cols): TIMELINE */}
          <div className="lg:col-span-6 bg-[#141B29] border border-[#243047] rounded-[8px] flex flex-col min-h-0 overflow-hidden">
            {/* Timeline Tabs + Transport */}
            <div className="h-[34px] shrink-0 px-3 border-b border-[#243047] flex items-center justify-between gap-2">
              <div className="flex items-center gap-4 h-full text-[11.5px]">
                {(
                  ['Timeline', 'Dope Sheet', 'Graph Editor', 'Audio Editor'] as LeftTimelineTab[]
                ).map((t) => {
                  const active = leftTab === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setLeftTab(t)}
                      className={`h-full border-b-2 transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[#2D7FF9] text-white font-semibold'
                          : 'border-transparent text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onTogglePlay}
                  aria-label={isPlaying ? 'Pause playback' : 'Play composition'}
                  title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                  className="w-6 h-6 rounded-[5px] bg-[#2563EB] hover:bg-[#3B82F6] text-white flex items-center justify-center"
                >
                  {isPlaying ? (
                    <Pause className="w-3 h-3" />
                  ) : (
                    <Play className="w-3 h-3" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onToggleLoop}
                  aria-label="Toggle loop playback"
                  title="Loop"
                  className={`w-6 h-6 rounded-[5px] flex items-center justify-center ${
                    loop ? 'text-[#2D7FF9]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Repeat className="w-3 h-3" />
                </button>
                {selectedLayer && (
                  <>
                    <button
                      type="button"
                      title="Split Clip"
                      onClick={() => onSplitLayer(selectedLayer.id)}
                      className="w-6 h-6 rounded-[5px] text-slate-400 hover:text-white flex items-center justify-center"
                    >
                      <Scissors className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Keyframe All"
                      onClick={() => onAddAllKeyframesAtPlayhead(selectedLayer.id)}
                      className="w-6 h-6 rounded-[5px] text-[#2D7FF9] hover:text-white flex items-center justify-center"
                    >
                      <Diamond className="w-3 h-3" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Ruler */}
            <div className="h-[22px] shrink-0 flex border-b border-[#1E293D] bg-[#111723]">
              <div className="w-[104px] shrink-0 border-r border-[#1E293D]" />
              <div
                ref={rulerRef}
                onPointerDown={handleRulerPointerDown}
                className="flex-1 relative cursor-ew-resize select-none"
              >
                {Array.from(
                  { length: Math.min(11, Math.ceil(project.duration)) },
                  (_, sec) => {
                    const pct = (sec / project.duration) * 100;
                    return (
                      <div
                        key={sec}
                        style={{ left: `${pct}%` }}
                        className="absolute top-0 bottom-0 flex flex-col justify-between text-[9.5px] font-mono text-slate-400 tabular-nums -translate-x-1/2"
                      >
                        <span className="pt-0.5">{sec}s</span>
                        <span className="w-px h-1.5 bg-[#334155] mx-auto" />
                      </div>
                    );
                  }
                )}
                {/* Cobalt Playhead Scrubber Head */}
                <div
                  style={{ left: `${playheadPct}%` }}
                  className="absolute top-0 bottom-0 -translate-x-1/2 pointer-events-none z-20 flex flex-col items-center"
                >
                  <div className="w-3 h-2.5 rounded-t-[2px] bg-[#2D7FF9] shadow" />
                  <div className="w-[1.5px] flex-1 bg-[#2D7FF9]" />
                </div>
              </div>
            </div>

            {/* Colored Rounded Track Bars + Waveform */}
            <div className="flex-1 min-h-0 overflow-y-auto relative">
              {orderedLayers.map((layer) => {
                const isSel = layer.id === selectedLayer?.id;
                const barLeft = (layer.startTime / project.duration) * 100;
                const barWidth = Math.max(
                  6,
                  ((layer.endTime - layer.startTime) / project.duration) * 100
                );

                const allKfs: Array<{
                  prop: AnimatableProperty;
                  kf: Keyframe;
                }> = [];
                (Object.keys(layer.keyframes) as AnimatableProperty[]).forEach(
                  (prop) => {
                    (layer.keyframes[prop] || []).forEach((kf) =>
                      allKfs.push({ prop, kf })
                    );
                  }
                );

                return (
                  <div
                    key={layer.id}
                    className={`h-[26px] flex items-center border-b border-[#1A2233] ${
                      isSel ? 'bg-[#182235]/80' : 'hover:bg-[#161F30]/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectLayer(layer.id)}
                      className="w-[104px] shrink-0 h-full px-2.5 flex items-center gap-2 border-r border-[#1E293D] text-left"
                    >
                      <TimelineTrackGlyph type={layer.type} name={layer.name} />
                      <span className="text-[11px] text-slate-200 truncate">
                        {layer.name}
                      </span>
                    </button>

                    <div className="flex-1 h-full relative">
                      <div
                        onPointerDown={(e) => startBarDrag(e, layer, 'move')}
                        style={{
                          left: `${barLeft}%`,
                          width: `${barWidth}%`,
                          backgroundColor: layer.trackColor || '#2E6BE6',
                        }}
                        className="absolute top-[4px] bottom-[4px] rounded-[5px] cursor-grab active:cursor-grabbing flex items-center justify-between opacity-95 shadow-sm"
                      >
                        <div
                          onPointerDown={(e) => startBarDrag(e, layer, 'left')}
                          className="w-1.5 h-full cursor-ew-resize hover:bg-white/40 rounded-l-[5px]"
                        />
                        <div
                          onPointerDown={(e) => startBarDrag(e, layer, 'right')}
                          className="w-1.5 h-full cursor-ew-resize hover:bg-white/40 rounded-r-[5px]"
                        />
                      </div>

                      {allKfs.map(({ prop, kf }) => {
                        const leftPct = (kf.time / project.duration) * 100;
                        return (
                          <button
                            key={kf.id}
                            type="button"
                            title={`${prop}: ${kf.value}`}
                            aria-label={`${layer.name} ${prop} keyframe`}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              onSelectLayer(layer.id);
                              onSeek(kf.time);
                              const trackWidth =
                                rulerRef.current?.getBoundingClientRect()
                                  .width || 600;
                              const startX = e.clientX;
                              const origTime = kf.time;
                              startWindowPointerDrag(e, (ev) => {
                                const dt =
                                  ((ev.clientX - startX) / trackWidth) *
                                  project.duration;
                                const nextT = Math.max(
                                  0,
                                  Math.min(project.duration, origTime + dt)
                                );
                                onMoveKeyframeTime(
                                  layer.id,
                                  prop,
                                  kf.id,
                                  Math.round(nextT * 100) / 100
                                );
                              });
                            }}
                            style={{ left: `${leftPct}%` }}
                            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-white border border-slate-900 hover:scale-125 transition-transform z-10 cursor-ew-resize"
                          />
                        );
                      })}

                      <div
                        style={{ left: `${playheadPct}%` }}
                        className="absolute top-0 bottom-0 w-[1.5px] bg-[#2D7FF9] pointer-events-none z-20"
                      />
                    </div>
                  </div>
                );
              })}

              {/* Teal Audio Tick Waveform Strip at Bottom of Tracks */}
              <div className="h-[18px] flex items-center bg-[#101622]">
                <div className="w-[104px] shrink-0 h-full border-r border-[#1E293D]" />
                <div className="flex-1 h-full relative flex items-end gap-[2px] px-1 py-0.5">
                  {project.waveform.map((amp, i) => (
                    <div
                      key={i}
                      className="flex-1 bg-[#1CA5A8]/65 rounded-t-[1px]"
                      style={{ height: `${Math.max(18, amp * 100)}%` }}
                    />
                  ))}
                  <div
                    style={{ left: `${playheadPct}%` }}
                    className="absolute top-0 bottom-0 w-[1.5px] bg-[#2D7FF9] pointer-events-none z-20"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* MIDDLE COLUMN (~24% -> 3 cols): GRAPH EDITOR */}
          <div className="lg:col-span-3 bg-[#141B29] border border-[#243047] rounded-[8px] flex flex-col min-h-0 overflow-hidden">
            <div className="h-[30px] shrink-0 px-3 border-b border-[#243047] flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-slate-100">
                Graph Editor
              </span>
              <select
                aria-label="Graph Property"
                value={graphProp}
                onChange={(e) => setGraphProp(e.target.value as AnimatableProperty)}
                className="bg-transparent text-[10.5px] text-slate-400 focus:outline-none cursor-pointer"
              >
                {(Object.keys(PROPERTY_META) as AnimatableProperty[]).map((p) => (
                  <option key={p} value={p} className="bg-[#141B29]">
                    {PROPERTY_META[p].label}
                  </option>
                ))}
              </select>
            </div>

            {/* Graph Mini Tool Bar + Bezier Dropdown */}
            <div className="h-[32px] shrink-0 px-2.5 border-b border-[#1E293D] flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1">
                {(
                  [
                    { tool: 'select' as EditorTool, icon: <MousePointer className="w-3 h-3" /> },
                    { tool: 'move' as EditorTool, icon: <Move className="w-3 h-3" /> },
                    { tool: 'scale' as EditorTool, icon: <Scaling className="w-3 h-3" /> },
                    { tool: 'rotate' as EditorTool, icon: <RotateCw className="w-3 h-3" /> },
                    { tool: 'inset' as EditorTool, icon: <Sliders className="w-3 h-3" /> },
                  ]
                ).map((b) => (
                  <button
                    key={b.tool}
                    type="button"
                    onClick={() => onChangeTool(b.tool)}
                    className={`w-6 h-6 rounded-[5px] flex items-center justify-center transition-colors ${
                      activeTool === b.tool
                        ? 'bg-[#2563EB] text-white'
                        : 'text-slate-400 hover:text-white hover:bg-[#1C263B]'
                    }`}
                  >
                    {b.icon}
                  </button>
                ))}
              </div>

              <div className="relative flex items-center">
                <select
                  aria-label="Bezier Curve Mode"
                  value={activeKf?.easing ?? graphEasing}
                  onChange={(e) => {
                    const nextEasing = e.target.value as EasingType;
                    setGraphEasing(nextEasing);
                    if (selectedLayer && activeKf) {
                      const preset =
                        nextEasing === 'linear' ||
                        nextEasing === 'easeIn' ||
                        nextEasing === 'easeOut' ||
                        nextEasing === 'easeInOut'
                          ? EASING_PRESETS[nextEasing]
                          : activeKf.bezier;
                      onUpdateKeyframeFull(selectedLayer.id, graphProp, activeKf.id, {
                        easing: nextEasing,
                        bezier: preset,
                      });
                    }
                  }}
                  className="appearance-none pl-2 pr-5 py-0.5 text-[10.5px] rounded-[5px] bg-[#0B0F17] border border-[#243047] text-slate-200 focus:outline-none cursor-pointer"
                >
                  <option value="custom">Bezier</option>
                  <option value="easeInOut">Ease In-Out</option>
                  <option value="easeOut">Ease Out</option>
                  <option value="linear">Linear</option>
                  <option value="spring">Spring</option>
                </select>
                <ChevronDown className="w-3 h-3 text-slate-400 absolute right-1 pointer-events-none" />
              </div>
            </div>

            {/* Multi-Curve Gridded SVG Canvas */}
            <div className="flex-1 min-h-0 p-1.5">
              <div className="w-full h-full rounded-[6px] bg-[#0C121E] border border-[#1E293D] overflow-hidden relative">
                <svg
                  ref={graphSvgRef}
                  viewBox="0 0 260 120"
                  preserveAspectRatio="none"
                  className="w-full h-full"
                >
                  {[0.25, 0.5, 0.75].map((r) => (
                    <React.Fragment key={r}>
                      <line
                        x1={0}
                        y1={r * 120}
                        x2={260}
                        y2={r * 120}
                        stroke="#1E293D"
                        strokeWidth="1"
                      />
                      <line
                        x1={r * 260}
                        y1={0}
                        x2={r * 260}
                        y2={120}
                        stroke="#1E293D"
                        strokeWidth="1"
                      />
                    </React.Fragment>
                  ))}

                  {/* Gold Ease Curve */}
                  <path
                    d="M 10 112 C 80 108, 155 48, 245 14"
                    fill="none"
                    stroke="#FBBF24"
                    strokeWidth="2"
                  />
                  {/* Violet Acceleration Curve */}
                  <path
                    d="M 10 112 C 110 114, 185 95, 245 26"
                    fill="none"
                    stroke="#A855F7"
                    strokeWidth="2"
                  />
                  {/* Primary Cobalt Blue Active Curve (live from selected layer or default smooth curve) */}
                  {curveSamples.length > 1 ? (
                    <polyline
                      fill="none"
                      stroke="#3B82F6"
                      strokeWidth="2.2"
                      points={curveSamples
                        .map((pt) => {
                          const sx = 10 + (pt.time / project.duration) * 238;
                          const normY =
                            (pt.value - propMeta.min) /
                            Math.max(1e-4, propMeta.max - propMeta.min);
                          const sy = 112 - Math.max(0.05, Math.min(0.95, normY)) * 96;
                          return `${sx.toFixed(1)},${sy.toFixed(1)}`;
                        })
                        .join(' ')}
                    />
                  ) : (
                    <path
                      d="M 10 112 C 45 55, 110 22, 245 10"
                      fill="none"
                      stroke="#3B82F6"
                      strokeWidth="2.2"
                    />
                  )}

                  {/* White Curve Nodes directly on Gold & Violet curves */}
                  <circle cx="136.9" cy="64.5" r="2.8" fill="#F8FAFC" />
                  <circle cx="197.0" cy="68.8" r="2.8" fill="#F8FAFC" />

                  {propKeyframes.map((kf) => {
                    const cx = 10 + (kf.time / project.duration) * 238;
                    const normY =
                      (kf.value - propMeta.min) /
                      Math.max(1e-4, propMeta.max - propMeta.min);
                    const cy = 112 - Math.max(0.05, Math.min(0.95, normY)) * 96;
                    return (
                      <circle
                        key={kf.id}
                        cx={cx}
                        cy={cy}
                        r="3.8"
                        fill="#FFFFFF"
                        stroke="#2D7FF9"
                        strokeWidth="1.5"
                        className="cursor-move"
                        onPointerDown={(e) => handleGraphKfDrag(e, kf)}
                      />
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (~24% -> 3 cols): QUICK TOOLS */}
          <div className="lg:col-span-3 bg-[#141B29] border border-[#243047] rounded-[8px] flex flex-col min-h-0 overflow-hidden">
            <div className="h-[30px] shrink-0 px-3 border-b border-[#243047] flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-slate-100">
                Quick Tools
              </span>
            </div>

            <div className="flex-1 p-2.5 grid grid-cols-2 gap-2 content-center">
              {quickTools.map((qt) => (
                <button
                  key={qt.id}
                  type="button"
                  data-testid={`quick-tool-${qt.id}`}
                  onClick={qt.onClick}
                  className="h-[46px] px-3 rounded-[7px] bg-[#192234] hover:bg-[#222F47] border border-[#283754] hover:border-[#2D7FF9] flex items-center gap-2.5 text-[11.5px] font-medium text-slate-200 hover:text-white transition-colors cursor-pointer"
                >
                  {qt.icon}
                  <span>{qt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
