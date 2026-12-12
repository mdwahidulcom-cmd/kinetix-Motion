import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, PanelBottomOpen } from 'lucide-react';
import type {
  AnimatableProperty,
  EditorTool,
  Keyframe,
  LayerMask,
  LayerType,
  Mesh2DTopology,
  ModifierType,
  MotionLayer,
  MotionProject,
  SelectionMode,
  StudioModifier,
} from './engine/types';
import { DEMO_PROJECTS, createBlankLayer } from './engine/presets';
import {
  DEFAULT_LAYER_MASK,
  hasKeyframeNear,
  removeKeyframe,
  sortKeyframes,
  splitLayerAtTime,
  upsertKeyframe,
} from './engine/interpolation';
import {
  applyBevel2D,
  applyBevel3D,
  applyExtrude2D,
  applyExtrude3D,
  applyInsetFace2D,
  applyInsetFace3D,
  applyLoopCut2D,
  applyLoopCut3D,
  createCircleMesh2D,
  createDefaultMesh2D,
  createEditableMesh3D,
  createStarMesh2D,
  deleteMesh3DSelection,
  deleteMeshElements2D,
  getLayerMesh2D,
  subdivideMesh3D,
  type EditableMesh3D,
} from './engine/meshTopology';
import { createModifier } from './engine/modifiers';
import { TopBar, type StudioMode, type WorkspaceTab } from './components/TopBar';
import { LeftToolDock } from './components/LeftToolDock';
import { AssetBrowserPanel } from './components/AssetBrowserPanel';
import { StageViewport } from './components/StageViewport';
import { RightStudioPanel } from './components/RightStudioPanel';
import { TimelineDock } from './components/TimelineDock';
import { AiMediaModal } from './components/AiMediaModal';
import { ExportHtmlModal } from './components/ExportHtmlModal';
import { VideoCreatorModal } from './components/VideoCreatorModal';
import type {
  ViewportProjection,
  ViewportShading,
} from './components/StudioPerspectiveStage3D';

const DEFAULT_STUDIO_PROJECT =
  DEMO_PROJECTS.find((p) => p.id === 'proj_motion_studio_pro') ??
  DEMO_PROJECTS[0];

const INITIAL_CUBE_MESH: EditableMesh3D = {
  ...createEditableMesh3D('cube', 0),
  id: 'm3d_ms_layer_cube',
  name: 'Cube.001',
  color: '#CBD5E1',
  position: [0, 0, 0],
  rotation: [0, 0, 0],
  modifiers: [
    {
      id: 'ms_mod_arr',
      type: 'array',
      enabled: false,
      count: 3,
      offsetX: 16,
      offsetY: 0,
      offsetZ: 0,
    },
    {
      id: 'ms_mod_bev',
      type: 'bevel',
      enabled: false,
      amount: 0.14,
      segments: 2,
    },
  ],
};

export default function App() {
  const [projects, setProjects] = useState<MotionProject[]>(DEMO_PROJECTS);
  const [activeProjectId, setActiveProjectId] = useState<string>(
    DEFAULT_STUDIO_PROJECT.id
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    'ms_layer_cube'
  );
  const [currentTime, setCurrentTime] = useState<number>(3.2);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [loop, setLoop] = useState<boolean>(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [aiModalOpen, setAiModalOpen] = useState<boolean>(false);
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);
  const [videoCreatorOpen, setVideoCreatorOpen] = useState<boolean>(false);
  const [timelineOpen, setTimelineOpen] = useState<boolean>(true);
  const [timelineHeight, setTimelineHeight] = useState<number>(236);
  const [maskEditMode, setMaskEditMode] = useState<boolean>(false);

  // Motion Studio Pro Shell State
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('Edit');
  const [studioMode, setStudioMode] = useState<StudioMode>('object');
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('face');
  const [activeTool, setActiveTool] = useState<EditorTool>('select');
  const [selectedSubIds2D, setSelectedSubIds2D] = useState<string[]>(['v0']);
  const [bevelSegments, setBevelSegments] = useState<number>(2);
  const [cameraPreviewEnabled, setCameraPreviewEnabled] = useState<boolean>(true);
  const [projection, setProjection] =
    useState<ViewportProjection>('perspective');
  const [shading, setShading] = useState<ViewportShading>('solid');
  const [viewportZoom, setViewportZoom] = useState<number>(100);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');

  const [meshes3DByLayerId, setMeshes3DByLayerId] = useState<
    Record<string, EditableMesh3D>
  >({
    ms_layer_cube: INITIAL_CUBE_MESH,
  });
  const [selectedSubIndex3D, setSelectedSubIndex3D] = useState<number>(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) ?? projects[0];

  const selectedLayer =
    activeProject.layers.find((l) => l.id === selectedLayerId) ?? null;

  const selectedMesh3D =
    selectedLayer?.type === 'mesh-3d'
      ? meshes3DByLayerId[selectedLayer.id] ?? null
      : null;

  const updateActiveProject = useCallback(
    (updater: (prev: MotionProject) => MotionProject) => {
      setProjects((list) =>
        list.map((p) => (p.id === activeProject.id ? updater(p) : p))
      );
    },
    [activeProject.id]
  );

  const handleSaveProject = useCallback(() => {
    setSaveStatus('saving');
    try {
      localStorage.setItem(
        `motion_studio_pro_${activeProject.id}`,
        JSON.stringify(activeProject)
      );
    } catch {
      // ignore quota errors
    }
    setTimeout(() => setSaveStatus('saved'), 220);
  }, [activeProject]);

  // Animation playback loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = ((now - lastTs) / 1000) * playbackSpeed;
      lastTs = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= activeProject.duration) {
          if (loop) return 0;
          setIsPlaying(false);
          return activeProject.duration;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, playbackSpeed, activeProject.duration, loop]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !activeProject.audioUrl) return;
    if (isPlaying) {
      if (Math.abs(audio.currentTime - currentTime) > 0.25) {
        audio.currentTime = currentTime;
      }
      audio.playbackRate = playbackSpeed;
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [isPlaying, activeProject.audioUrl, playbackSpeed, currentTime]);

  const handleUpdateLayer = useCallback(
    (layerId: string, updater: (layer: MotionLayer) => MotionLayer) => {
      updateActiveProject((proj) => ({
        ...proj,
        layers: proj.layers.map((l) => (l.id === layerId ? updater(l) : l)),
      }));
    },
    [updateActiveProject]
  );

  const handleUpdateLayerMesh = useCallback(
    (layerId: string, mesh: Mesh2DTopology) => {
      handleUpdateLayer(layerId, (l) => ({ ...l, mesh }));
    },
    [handleUpdateLayer]
  );

  const handleUpdateMesh3D = useCallback(
    (layerId: string, updater: (mesh: EditableMesh3D) => EditableMesh3D) => {
      setMeshes3DByLayerId((prev) => {
        const cur = prev[layerId];
        if (!cur) return prev;
        return { ...prev, [layerId]: updater(cur) };
      });
    },
    []
  );

  const handleTriggerLoopCut = useCallback(() => {
    const target = selectedLayer ?? activeProject.layers[0];
    if (!target) return;
    if (target.type === 'mesh-3d') {
      handleUpdateMesh3D(target.id, (m) => applyLoopCut3D(m));
      return;
    }
    handleUpdateLayer(target.id, (l) => ({
      ...l,
      mesh: applyLoopCut2D(getLayerMesh2D(l.type, l.mesh), 'vertical', 50),
    }));
  }, [selectedLayer, activeProject.layers, handleUpdateLayer, handleUpdateMesh3D]);

  const handleTriggerInsetFace = useCallback(() => {
    setSelectionMode('face');
    const target = selectedLayer ?? activeProject.layers[0];
    if (!target) return;
    if (target.type === 'mesh-3d') {
      handleUpdateMesh3D(target.id, (m) =>
        applyInsetFace3D(m, selectedSubIndex3D)
      );
      return;
    }
    handleUpdateLayer(target.id, (l) => ({
      ...l,
      mesh: applyInsetFace2D(getLayerMesh2D(l.type, l.mesh), 0.14),
    }));
  }, [
    selectedLayer,
    activeProject.layers,
    selectedSubIndex3D,
    handleUpdateLayer,
    handleUpdateMesh3D,
  ]);

  const handleTriggerExtrude = useCallback(() => {
    const target = selectedLayer ?? activeProject.layers[0];
    if (!target) return;
    if (target.type === 'mesh-3d') {
      handleUpdateMesh3D(target.id, (m) =>
        applyExtrude3D(m, selectedSubIndex3D)
      );
      return;
    }
    handleUpdateLayer(target.id, (l) => ({
      ...l,
      mesh: applyExtrude2D(
        getLayerMesh2D(l.type, l.mesh),
        selectionMode,
        selectedSubIds2D,
        12
      ),
    }));
  }, [
    selectedLayer,
    activeProject.layers,
    selectedSubIndex3D,
    selectionMode,
    selectedSubIds2D,
    handleUpdateLayer,
    handleUpdateMesh3D,
  ]);

  const handleTriggerBevel = useCallback(() => {
    const target = selectedLayer ?? activeProject.layers[0];
    if (!target) return;
    if (target.type === 'mesh-3d') {
      handleUpdateMesh3D(target.id, (m) =>
        applyBevel3D(m, 0.16, bevelSegments)
      );
      return;
    }
    handleUpdateLayer(target.id, (l) => ({
      ...l,
      mesh: applyBevel2D(
        getLayerMesh2D(l.type, l.mesh),
        selectionMode,
        selectedSubIds2D,
        0.16,
        bevelSegments
      ),
    }));
  }, [
    selectedLayer,
    activeProject.layers,
    bevelSegments,
    selectionMode,
    selectedSubIds2D,
    handleUpdateLayer,
    handleUpdateMesh3D,
  ]);

  const handleTriggerSubdivide = useCallback(() => {
    const target = selectedLayer ?? activeProject.layers[0];
    if (!target) return;
    if (target.type === 'mesh-3d') {
      handleUpdateMesh3D(target.id, (m) => subdivideMesh3D(m));
      return;
    }
    handleUpdateLayer(target.id, (l) => {
      const base = getLayerMesh2D(l.type, l.mesh);
      const vCut = applyLoopCut2D(base, 'vertical', 50);
      const hvCut = applyLoopCut2D(vCut, 'horizontal', 50);
      return { ...l, mesh: hvCut };
    });
  }, [selectedLayer, activeProject.layers, handleUpdateLayer, handleUpdateMesh3D]);

  const handleTriggerDeleteMesh = useCallback(() => {
    const target = selectedLayer ?? activeProject.layers[0];
    if (!target || target.type === 'camera-3d' || target.type === 'null-3d') {
      return;
    }
    if (target.type === 'mesh-3d') {
      handleUpdateMesh3D(target.id, (m) =>
        deleteMesh3DSelection(m, selectionMode, selectedSubIndex3D)
      );
      setSelectedSubIndex3D((idx) => Math.max(0, idx - 1));
      return;
    }
    handleUpdateLayer(target.id, (l) => ({
      ...l,
      mesh: deleteMeshElements2D(
        getLayerMesh2D(l.type, l.mesh),
        selectionMode,
        selectedSubIds2D
      ),
    }));
    setSelectedSubIds2D([]);
  }, [
    selectedLayer,
    activeProject.layers,
    selectionMode,
    selectedSubIndex3D,
    selectedSubIds2D,
    handleUpdateLayer,
    handleUpdateMesh3D,
  ]);

  const handleResetMesh = useCallback(() => {
    if (!selectedLayer) return;
    if (selectedLayer.type === 'mesh-3d') {
      handleUpdateMesh3D(selectedLayer.id, (m) => ({
        ...createEditableMesh3D(m.primitive, 0),
        id: m.id,
        name: m.name,
        color: m.color,
      }));
      return;
    }
    const fresh =
      selectedLayer.type === 'shape-circle' || selectedLayer.type === 'shape-ring'
        ? createCircleMesh2D(12)
        : selectedLayer.type === 'shape-star'
          ? createStarMesh2D(5)
          : createDefaultMesh2D();
    handleUpdateLayer(selectedLayer.id, (l) => ({ ...l, mesh: fresh }));
  }, [selectedLayer, handleUpdateLayer, handleUpdateMesh3D]);

  const handleAddModifier = useCallback(
    (type: ModifierType) => {
      const targetId = selectedLayerId || activeProject.layers[0]?.id;
      if (!targetId) return;
      const mod = createModifier(type);
      handleUpdateLayer(targetId, (l) => ({
        ...l,
        modifiers: [...(l.modifiers || []), mod],
      }));
      if (targetId && meshes3DByLayerId[targetId]) {
        handleUpdateMesh3D(targetId, (m) => ({
          ...m,
          modifiers: [...(m.modifiers || []), mod],
        }));
      }
    },
    [
      selectedLayerId,
      activeProject.layers,
      meshes3DByLayerId,
      handleUpdateLayer,
      handleUpdateMesh3D,
    ]
  );

  const handleUpdateModifier = useCallback(
    (modId: string, patch: Partial<StudioModifier>) => {
      const targetId = selectedLayerId || activeProject.layers[0]?.id;
      if (!targetId) return;
      handleUpdateLayer(targetId, (l) => ({
        ...l,
        modifiers: (l.modifiers || []).map((mod) =>
          mod.id === modId ? { ...mod, ...patch } : mod
        ),
      }));
      if (meshes3DByLayerId[targetId]) {
        handleUpdateMesh3D(targetId, (m) => ({
          ...m,
          modifiers: (m.modifiers || []).map((mod) =>
            mod.id === modId ? { ...mod, ...patch } : mod
          ),
        }));
      }
    },
    [
      selectedLayerId,
      activeProject.layers,
      meshes3DByLayerId,
      handleUpdateLayer,
      handleUpdateMesh3D,
    ]
  );

  const handleRemoveModifier = useCallback(
    (modId: string) => {
      const targetId = selectedLayerId || activeProject.layers[0]?.id;
      if (!targetId) return;
      handleUpdateLayer(targetId, (l) => ({
        ...l,
        modifiers: (l.modifiers || []).filter((mod) => mod.id !== modId),
      }));
      if (meshes3DByLayerId[targetId]) {
        handleUpdateMesh3D(targetId, (m) => ({
          ...m,
          modifiers: (m.modifiers || []).filter((mod) => mod.id !== modId),
        }));
      }
    },
    [
      selectedLayerId,
      activeProject.layers,
      meshes3DByLayerId,
      handleUpdateLayer,
      handleUpdateMesh3D,
    ]
  );

  const handleMoveModifier = useCallback(
    (modId: string, dir: 'up' | 'down') => {
      const targetId = selectedLayerId || activeProject.layers[0]?.id;
      if (!targetId) return;
      const reorder = (list: StudioModifier[]) => {
        const idx = list.findIndex((m) => m.id === modId);
        if (idx === -1) return list;
        const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= list.length) return list;
        const copy = [...list];
        [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
        return copy;
      };
      handleUpdateLayer(targetId, (l) => ({
        ...l,
        modifiers: reorder(l.modifiers || []),
      }));
      if (meshes3DByLayerId[targetId]) {
        handleUpdateMesh3D(targetId, (m) => ({
          ...m,
          modifiers: reorder(m.modifiers || []),
        }));
      }
    },
    [
      selectedLayerId,
      activeProject.layers,
      meshes3DByLayerId,
      handleUpdateLayer,
      handleUpdateMesh3D,
    ]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveProject();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setActiveTool('loop-cut');
        return;
      }

      switch (e.key.toLowerCase()) {
        case '1':
          setSelectionMode('vertex');
          setStudioMode('edit');
          break;
        case '2':
          setSelectionMode('edge');
          setStudioMode('edit');
          break;
        case '3':
          setSelectionMode('face');
          setStudioMode('edit');
          break;
        case 'v':
          setActiveTool('select');
          break;
        case 'g':
          setActiveTool('move');
          break;
        case 'r':
          setActiveTool('rotate');
          break;
        case 's':
          setActiveTool('scale');
          break;
        case 'e':
          setActiveTool('extrude');
          handleTriggerExtrude();
          break;
        case 'i':
          setActiveTool('inset');
          handleTriggerInsetFace();
          break;
        case 'b':
          setActiveTool('bevel');
          handleTriggerBevel();
          break;
        case 'l':
          setActiveTool('loop-cut');
          break;
        case 'k':
          setActiveTool('knife');
          break;
        case 'x':
        case 'delete':
        case 'backspace':
          if (
            selectionMode === 'vertex' ||
            selectionMode === 'edge' ||
            selectionMode === 'face'
          ) {
            e.preventDefault();
            handleTriggerDeleteMesh();
          }
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleSaveProject,
    handleTriggerExtrude,
    handleTriggerInsetFace,
    handleTriggerBevel,
    handleTriggerDeleteMesh,
    selectionMode,
  ]);

  const handleSelectProject = (id: string) => {
    setIsPlaying(false);
    setActiveProjectId(id);
    const target = projects.find((p) => p.id === id);
    const first3D = target?.layers.find((l) => l.type === 'mesh-3d');
    setSelectedLayerId(first3D?.id ?? target?.layers[0]?.id ?? null);
    setCurrentTime(id === 'proj_motion_studio_pro' ? 3.2 : 1.5);
    setProjection(id === 'proj_motion_studio_pro' ? 'perspective' : '2d');
  };

  const handleSeek = (time: number) => {
    const clamped = Math.max(0, Math.min(activeProject.duration, time));
    setCurrentTime(clamped);
    if (audioRef.current && activeProject.audioUrl) {
      audioRef.current.currentTime = clamped;
    }
  };

  const handleAddLayer = useCallback(
    (type: LayerType, overrides?: Partial<MotionLayer>) => {
      const nextLayer = createBlankLayer(type, activeProject.layers.length);
      const merged: MotionLayer = {
        ...nextLayer,
        ...overrides,
        content: {
          ...nextLayer.content,
          ...(overrides?.content || {}),
        },
        style: {
          ...nextLayer.style,
          ...(overrides?.style || {}),
        },
        endTime: Math.min(activeProject.duration, nextLayer.endTime),
      };

      if (type === 'mesh-3d') {
        const prim = merged.content.meshPrimitive || 'cube';
        const mesh3D = createEditableMesh3D(
          prim,
          Object.keys(meshes3DByLayerId).length
        );
        mesh3D.id = `m3d_${merged.id}`;
        mesh3D.name = merged.name;
        mesh3D.color = '#CBD5E1';
        mesh3D.position = [
          Object.keys(meshes3DByLayerId).length === 0 ? 0 : 1.4,
          0,
          0,
        ];
        setMeshes3DByLayerId((prev) => ({
          ...prev,
          [merged.id]: mesh3D,
        }));
        if (projection === '2d') setProjection('perspective');
      }

      updateActiveProject((proj) => ({
        ...proj,
        layers: [...proj.layers, merged],
      }));
      setSelectedLayerId(merged.id);
    },
    [
      activeProject.layers.length,
      activeProject.duration,
      meshes3DByLayerId,
      projection,
      updateActiveProject,
    ]
  );

  const handleToggleVisibility = (id: string) => {
    handleUpdateLayer(id, (l) => ({ ...l, visible: !l.visible }));
  };

  const handleToggleLock = (id: string) => {
    handleUpdateLayer(id, (l) => ({ ...l, locked: !l.locked }));
  };

  const handleMoveLayer = (id: string, direction: 'up' | 'down') => {
    handleUpdateLayer(id, (l) => ({
      ...l,
      zIndex: Math.max(1, l.zIndex + (direction === 'up' ? 1 : -1)),
    }));
  };

  const handleDuplicateLayer = (id: string) => {
    const source = activeProject.layers.find((l) => l.id === id);
    if (!source) return;
    const copyId = `layer_${Date.now().toString(36)}`;
    const copy: MotionLayer = {
      ...JSON.parse(JSON.stringify(source)),
      id: copyId,
      name: `${source.name} Copy`,
      zIndex: source.zIndex + 1,
      baseTransform: {
        ...source.baseTransform,
        x: Math.min(90, source.baseTransform.x + 5),
        y: Math.min(90, source.baseTransform.y + 5),
      },
    };
    if (source.type === 'mesh-3d' && meshes3DByLayerId[source.id]) {
      const mCopy: EditableMesh3D = {
        ...JSON.parse(JSON.stringify(meshes3DByLayerId[source.id])),
        id: `m3d_${copyId}`,
        name: copy.name,
        position: [
          meshes3DByLayerId[source.id].position[0] + 1.4,
          meshes3DByLayerId[source.id].position[1],
          meshes3DByLayerId[source.id].position[2],
        ],
      };
      setMeshes3DByLayerId((prev) => ({ ...prev, [copyId]: mCopy }));
    }
    updateActiveProject((proj) => ({
      ...proj,
      layers: [...proj.layers, copy],
    }));
    setSelectedLayerId(copy.id);
  };

  const handleDeleteLayer = (id: string) => {
    updateActiveProject((proj) => ({
      ...proj,
      layers: proj.layers
        .filter((l) => l.id !== id)
        .map((l) => (l.parentId === id ? { ...l, parentId: null } : l)),
    }));
    setMeshes3DByLayerId((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (selectedLayerId === id) {
      setSelectedLayerId(null);
    }
  };

  const handleToggleKeyframe = (
    layerId: string,
    prop: AnimatableProperty,
    currentVal: number
  ) => {
    handleUpdateLayer(layerId, (layer) => {
      const existing = hasKeyframeNear(layer.keyframes[prop], currentTime);
      const nextList = existing
        ? removeKeyframe(layer.keyframes[prop], existing.id)
        : upsertKeyframe(
            layer.keyframes[prop],
            currentTime,
            currentVal,
            'easeInOut'
          );
      return {
        ...layer,
        keyframes: { ...layer.keyframes, [prop]: nextList },
      };
    });
  };

  const handleSetPropertyValue = (
    layerId: string,
    prop: AnimatableProperty,
    value: number
  ) => {
    handleUpdateLayer(layerId, (layer) => {
      const hasKfs = (layer.keyframes[prop]?.length ?? 0) > 0;
      if (hasKfs) {
        return {
          ...layer,
          keyframes: {
            ...layer.keyframes,
            [prop]: upsertKeyframe(layer.keyframes[prop], currentTime, value),
          },
        };
      }
      return {
        ...layer,
        baseTransform: { ...layer.baseTransform, [prop]: value },
      };
    });
  };

  const handleDragLayerPosition = (layerId: string, x: number, y: number) => {
    handleUpdateLayer(layerId, (layer) => {
      const hasXKfs = (layer.keyframes.x?.length ?? 0) > 0;
      const hasYKfs = (layer.keyframes.y?.length ?? 0) > 0;
      return {
        ...layer,
        baseTransform: {
          ...layer.baseTransform,
          x: hasXKfs ? layer.baseTransform.x : x,
          y: hasYKfs ? layer.baseTransform.y : y,
        },
        keyframes: {
          ...layer.keyframes,
          ...(hasXKfs
            ? { x: upsertKeyframe(layer.keyframes.x, currentTime, x) }
            : {}),
          ...(hasYKfs
            ? { y: upsertKeyframe(layer.keyframes.y, currentTime, y) }
            : {}),
        },
      };
    });
  };

  const handleMoveKeyframeTime = (
    layerId: string,
    prop: AnimatableProperty,
    kfId: string,
    newTime: number
  ) => {
    handleUpdateLayer(layerId, (layer) => {
      const list = (layer.keyframes[prop] || []).map((k) =>
        k.id === kfId ? { ...k, time: newTime } : k
      );
      return {
        ...layer,
        keyframes: { ...layer.keyframes, [prop]: sortKeyframes(list) },
      };
    });
  };

  const handleUpdateKeyframeFull = (
    layerId: string,
    prop: AnimatableProperty,
    kfId: string,
    patch: Partial<Keyframe>
  ) => {
    handleUpdateLayer(layerId, (layer) => {
      const list = (layer.keyframes[prop] || []).map((k) =>
        k.id === kfId ? { ...k, ...patch } : k
      );
      return {
        ...layer,
        keyframes: { ...layer.keyframes, [prop]: sortKeyframes(list) },
      };
    });
  };

  const handleAddAllKeyframesAtPlayhead = (layerId: string) => {
    handleUpdateLayer(layerId, (layer) => {
      const props: AnimatableProperty[] = [
        'x',
        'y',
        'scale',
        'rotation',
        'opacity',
        'blur',
      ];
      const nextKfs = { ...layer.keyframes };
      for (const prop of props) {
        const list = nextKfs[prop] || [];
        if (!hasKeyframeNear(list, currentTime)) {
          nextKfs[prop] = upsertKeyframe(
            list,
            currentTime,
            layer.baseTransform[prop],
            'easeInOut'
          );
        }
      }
      return { ...layer, keyframes: nextKfs };
    });
  };

  const handleApplyIconToSelected = (iconName: string, iconSvg: string) => {
    if (!selectedLayerId) return;
    handleUpdateLayer(selectedLayerId, (layer) => ({
      ...layer,
      content: { ...layer.content, iconName, iconSvg },
    }));
  };

  const handleGeneratedProject = (newProj: MotionProject) => {
    setProjects((prev) => [newProj, ...prev]);
    setActiveProjectId(newProj.id);
    setSelectedLayerId(newProj.layers[0]?.id ?? null);
    setProjection('2d');
    setCurrentTime(0.5);
    setIsPlaying(true);
  };

  const handleCreateVideoLayer = ({
    name,
    videoUrl,
    duration,
  }: {
    name: string;
    videoUrl: string;
    duration: number;
  }) => {
    const base = createBlankLayer('video-clip', activeProject.layers.length);
    const clipEnd = Math.max(2, Math.round(duration * 10) / 10);
    const videoLayer: MotionLayer = {
      ...base,
      name,
      startTime: 0,
      endTime: clipEnd,
      content: {
        ...base.content,
        title: name,
        videoUrl,
        videoTrimStart: 0,
        muted: true,
      },
    };
    updateActiveProject((proj) => ({
      ...proj,
      duration: Math.max(proj.duration, clipEnd),
      layers: [...proj.layers, videoLayer],
    }));
    setSelectedLayerId(videoLayer.id);
    setCurrentTime(1.5);
  };

  const handleUpdateLayerMask = (
    layerId: string,
    patch: Partial<LayerMask>
  ) => {
    handleUpdateLayer(layerId, (layer) => ({
      ...layer,
      mask: { ...DEFAULT_LAYER_MASK, ...layer.mask, ...patch },
    }));
  };

  const handleSplitLayer = (layerId: string) => {
    const target = activeProject.layers.find((l) => l.id === layerId);
    if (!target) return;
    const splitPoint =
      currentTime > target.startTime + 0.15 &&
      currentTime < target.endTime - 0.15
        ? currentTime
        : (target.startTime + target.endTime) / 2;
    const result = splitLayerAtTime(target, splitPoint);
    if (!result) return;
    const [firstHalf, secondHalf] = result;
    if (target.type === 'mesh-3d' && meshes3DByLayerId[target.id]) {
      setMeshes3DByLayerId((prev) => ({
        ...prev,
        [secondHalf.id]: {
          ...JSON.parse(JSON.stringify(prev[target.id])),
          id: `m3d_${secondHalf.id}`,
        },
      }));
    }
    updateActiveProject((proj) => ({
      ...proj,
      layers: proj.layers.flatMap((l) =>
        l.id === layerId ? [firstHalf, secondHalf] : [l]
      ),
    }));
    setSelectedLayerId(secondHalf.id);
  };

  const handleChangeWorkspaceTab = (next: WorkspaceTab) => {
    setWorkspaceTab(next);
    if (next === 'Motion') {
      setProjection('2d');
    } else if (next === '3D' || next === 'Edit') {
      setProjection('perspective');
    }
  };

  const resolutionLabel =
    activeProject.aspectRatio === '9:16'
      ? '1080 × 1920'
      : activeProject.aspectRatio === '1:1'
        ? '1080 × 1080'
        : '1920 × 1080';

  return (
    <div className="min-h-screen lg:h-screen w-screen lg:overflow-hidden flex flex-col bg-[#0D111A] text-slate-100">
      {activeProject.audioUrl && (
        <audio ref={audioRef} src={activeProject.audioUrl} className="hidden" />
      )}

      <TopBar
        projects={projects}
        activeProjectId={activeProject.id}
        workspaceTab={workspaceTab}
        studioMode={studioMode}
        activeTool={activeTool}
        selectionMode={selectionMode}
        shading={shading}
        onSelectProject={handleSelectProject}
        onChangeWorkspaceTab={handleChangeWorkspaceTab}
        onChangeStudioMode={setStudioMode}
        onChangeTool={setActiveTool}
        onChangeSelectionMode={setSelectionMode}
        onChangeShading={setShading}
        onDeleteMesh={handleTriggerDeleteMesh}
        onSaveProject={handleSaveProject}
        onOpenAiModal={() => setAiModalOpen(true)}
        onOpenExportModal={() => setExportModalOpen(true)}
        onOpenVideoCreator={() => setVideoCreatorOpen(true)}
        onAddCube={() =>
          handleAddLayer('mesh-3d', {
            name: `Cube.${activeProject.layers.length}`,
            content: { title: 'Cube', meshPrimitive: 'cube' },
          })
        }
        onAddCamera={() => handleAddLayer('camera-3d')}
        onTogglePlay={() => setIsPlaying((p) => !p)}
      />

      {/* 4-Column Upper Workspace: Left Rail | Asset Browser | Center Stage | Right Object Properties */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row gap-1.5 p-1.5 pb-0.5 overflow-hidden">
        <LeftToolDock
          activeTool={activeTool}
          onChangeTool={setActiveTool}
          onTriggerLoopCut={handleTriggerLoopCut}
          onTriggerExtrude={handleTriggerExtrude}
          onTriggerInsetFace={handleTriggerInsetFace}
          onTriggerBevel={handleTriggerBevel}
          onTriggerSubdivide={handleTriggerSubdivide}
          onTriggerDeleteMesh={handleTriggerDeleteMesh}
          onResetMesh={handleResetMesh}
          onAddLayer={handleAddLayer}
        />

        <AssetBrowserPanel
          onAddLayer={handleAddLayer}
          onOpenVideoCreator={() => setVideoCreatorOpen(true)}
          onOpenAiModal={() => setAiModalOpen(true)}
        />

        <StageViewport
          project={activeProject}
          currentTime={currentTime}
          isPlaying={isPlaying}
          selectedLayerId={selectedLayerId}
          maskEditMode={maskEditMode}
          selectionMode={selectionMode}
          activeTool={activeTool}
          selectedSubIds2D={selectedSubIds2D}
          bevelSegments={bevelSegments}
          cameraPreviewEnabled={cameraPreviewEnabled}
          meshes3DByLayerId={meshes3DByLayerId}
          selectedSubIndex3D={selectedSubIndex3D}
          projection={projection}
          shading={shading}
          viewportZoom={viewportZoom}
          onChangeProjection={setProjection}
          onChangeShading={setShading}
          onChangeTool={setActiveTool}
          onToggleCameraPreview={() => setCameraPreviewEnabled((v) => !v)}
          onSelectSubIds2D={setSelectedSubIds2D}
          onSelectLayer={setSelectedLayerId}
          onDragLayerPosition={handleDragLayerPosition}
          onTransformLayerScalar={handleSetPropertyValue}
          onUpdateLayerMask={handleUpdateLayerMask}
          onUpdateLayerMesh={handleUpdateLayerMesh}
          onUpdateLayerHtml={(layerId, snippet) =>
            handleUpdateLayer(layerId, (l) => ({
              ...l,
              content: { ...l.content, htmlSnippet: snippet },
            }))
          }
          onSelectSubIndex3D={setSelectedSubIndex3D}
          onUpdateMesh3D={(layerId, nextMesh) =>
            handleUpdateMesh3D(layerId, () => nextMesh)
          }
        />

        <RightStudioPanel
          selectionMode={selectionMode}
          layers={activeProject.layers}
          selectedLayer={selectedLayer}
          currentTime={currentTime}
          duration={activeProject.duration}
          aspectRatio={activeProject.aspectRatio}
          maskEditMode={maskEditMode}
          bevelSegments={bevelSegments}
          selectedMesh3D={selectedMesh3D}
          selectedSubIndex3D={selectedSubIndex3D}
          onChangeBevelSegments={setBevelSegments}
          onChangeAspectRatio={(ratio) =>
            updateActiveProject((p) => ({ ...p, aspectRatio: ratio }))
          }
          onSelectLayer={setSelectedLayerId}
          onAddLayer={handleAddLayer}
          onToggleVisibility={handleToggleVisibility}
          onToggleLock={handleToggleLock}
          onMoveLayer={handleMoveLayer}
          onDuplicateLayer={handleDuplicateLayer}
          onDeleteLayer={handleDeleteLayer}
          onUpdateLayer={handleUpdateLayer}
          onUpdateLayerMesh={handleUpdateLayerMesh}
          onToggleKeyframe={handleToggleKeyframe}
          onSetPropertyValue={handleSetPropertyValue}
          onToggleMaskEditMode={() => setMaskEditMode((m) => !m)}
          onSplitLayer={handleSplitLayer}
          onApplyIconToSelected={handleApplyIconToSelected}
          onOpenAiModal={() => setAiModalOpen(true)}
          onOpenVideoCreator={() => setVideoCreatorOpen(true)}
          onOpenExportModal={() => setExportModalOpen(true)}
          onTriggerLoopCut={handleTriggerLoopCut}
          onTriggerExtrude={handleTriggerExtrude}
          onTriggerInsetFace={handleTriggerInsetFace}
          onTriggerBevel={handleTriggerBevel}
          onTriggerSubdivide={handleTriggerSubdivide}
          onTriggerDeleteMesh={handleTriggerDeleteMesh}
          onResetMesh={handleResetMesh}
          onAddModifier={handleAddModifier}
          onUpdateModifier={handleUpdateModifier}
          onRemoveModifier={handleRemoveModifier}
          onMoveModifier={handleMoveModifier}
          onUpdateMesh3D={handleUpdateMesh3D}
          onSelectSubIndex3D={setSelectedSubIndex3D}
        />
      </main>

      {/* 3-Column Resizable Bottom Dock: Timeline | Graph Editor | Quick Tools */}
      {timelineOpen ? (
        <TimelineDock
          project={activeProject}
          currentTime={currentTime}
          isPlaying={isPlaying}
          loop={loop}
          playbackSpeed={playbackSpeed}
          selectedLayerId={selectedLayerId}
          activeTool={activeTool}
          onChangeTool={setActiveTool}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onSeek={handleSeek}
          onToggleLoop={() => setLoop((l) => !l)}
          onChangeSpeed={setPlaybackSpeed}
          onSelectLayer={(id) => setSelectedLayerId(id)}
          onToggleVisibility={handleToggleVisibility}
          onUpdateLayerTiming={(id, startTime, endTime) =>
            handleUpdateLayer(id, (l) => ({ ...l, startTime, endTime }))
          }
          onMoveKeyframeTime={handleMoveKeyframeTime}
          onUpdateKeyframeFull={handleUpdateKeyframeFull}
          onAddAllKeyframesAtPlayhead={handleAddAllKeyframesAtPlayhead}
          height={timelineHeight}
          onChangeHeight={setTimelineHeight}
          onCloseTimeline={() => setTimelineOpen(false)}
          onSplitLayer={handleSplitLayer}
          onTriggerExtrude={handleTriggerExtrude}
          onTriggerDeleteMesh={handleTriggerDeleteMesh}
          onAddModifier={handleAddModifier}
        />
      ) : (
        <div className="h-7 shrink-0 px-3 flex items-center justify-end">
          <button
            type="button"
            onClick={() => setTimelineOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-0.5 text-[11px] font-medium rounded bg-[#2563EB] text-white"
          >
            <PanelBottomOpen className="w-3 h-3" />
            <span>Show Timeline</span>
          </button>
        </div>
      )}

      {/* Bottom Status Footer */}
      <footer className="h-[28px] shrink-0 px-3 border-t border-[#243047] bg-[#111723] flex items-center justify-between text-[11px] text-slate-300 select-none">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-slate-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>{saveStatus === 'saving' ? 'Saving...' : 'Project Saved'}</span>
          </span>
          <span className="text-[#2D3B55]">|</span>
          <span className="font-mono text-slate-300 tabular-nums">
            {resolutionLabel}
          </span>
          <span className="text-[#2D3B55]">|</span>
          <span className="font-mono text-slate-300 tabular-nums">
            {activeProject.fps || 60} FPS
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="font-mono text-slate-300 tabular-nums">
            {viewportZoom}%
          </span>
          <input
            type="range"
            aria-label="Viewport Zoom"
            min={70}
            max={140}
            step={5}
            value={viewportZoom}
            onChange={(e) => setViewportZoom(Number(e.target.value))}
            className="w-24 h-1.5 bg-[#0B0F17] rounded-lg accent-[#2D7FF9] cursor-pointer"
          />
        </div>
      </footer>

      <AiMediaModal
        open={aiModalOpen}
        aspectRatio={activeProject.aspectRatio}
        onClose={() => setAiModalOpen(false)}
        onGenerated={handleGeneratedProject}
      />

      <VideoCreatorModal
        open={videoCreatorOpen}
        onClose={() => setVideoCreatorOpen(false)}
        onCreateVideoLayer={handleCreateVideoLayer}
      />

      <ExportHtmlModal
        open={exportModalOpen}
        project={activeProject}
        onClose={() => setExportModalOpen(false)}
      />
    </div>
  );
}
