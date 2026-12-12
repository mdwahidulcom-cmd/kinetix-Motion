import React, { useState } from 'react';
import {
  Box,
  ChevronDown,
  Clapperboard,
  Globe,
  Grid2X2,
  Mic,
  MousePointer,
  Move,
  RotateCw,
  Save,
  Scaling,
  Sliders,
  SquareDashed,
  Trash2,
} from 'lucide-react';
import type {
  EditorTool,
  MotionProject,
  SelectionMode,
} from '../engine/types';
import type { ViewportShading } from './StudioPerspectiveStage3D';

export type WorkspaceTab = 'Edit' | 'Motion' | '3D' | 'Composite' | 'AI Studio';
export type StudioMode = 'object' | 'edit';

interface TopBarProps {
  projects: MotionProject[];
  activeProjectId: string;
  workspaceTab: WorkspaceTab;
  studioMode: StudioMode;
  activeTool: EditorTool;
  selectionMode: SelectionMode;
  shading: ViewportShading;
  onSelectProject: (id: string) => void;
  onChangeWorkspaceTab: (tab: WorkspaceTab) => void;
  onChangeStudioMode: (mode: StudioMode) => void;
  onChangeTool: (tool: EditorTool) => void;
  onChangeSelectionMode: (mode: SelectionMode) => void;
  onChangeShading: (shading: ViewportShading) => void;
  onDeleteMesh: () => void;
  onSaveProject: () => void;
  onOpenAiModal: () => void;
  onOpenExportModal: () => void;
  onOpenVideoCreator: () => void;
  onAddCube: () => void;
  onAddCamera: () => void;
  onTogglePlay: () => void;
}

const WORKSPACE_TABS: WorkspaceTab[] = [
  'Edit',
  'Motion',
  '3D',
  'Composite',
  'AI Studio',
];

export const TopBar: React.FC<TopBarProps> = ({
  projects,
  activeProjectId,
  workspaceTab,
  studioMode,
  activeTool,
  selectionMode,
  shading,
  onSelectProject,
  onChangeWorkspaceTab,
  onChangeStudioMode,
  onChangeTool,
  onChangeSelectionMode,
  onChangeShading,
  onDeleteMesh,
  onSaveProject,
  onOpenAiModal,
  onOpenExportModal,
  onOpenVideoCreator,
  onAddCube,
  onAddCamera,
  onTogglePlay,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  const menuActions: Record<
    string,
    Array<{ label: string; onClick: () => void }>
  > = {
    File: [
      ...projects.map((p) => ({
        label: `Open: ${p.title}`,
        onClick: () => onSelectProject(p.id),
      })),
      { label: 'Save Project (Ctrl+S)', onClick: onSaveProject },
      { label: 'Export HTML Composition', onClick: onOpenExportModal },
    ],
    Edit: [
      { label: 'Select Box (V)', onClick: () => onChangeTool('select') },
      { label: 'Move (G)', onClick: () => onChangeTool('move') },
      { label: 'Rotate (R)', onClick: () => onChangeTool('rotate') },
      { label: 'Scale (S)', onClick: () => onChangeTool('scale') },
      { label: 'Delete Element (X)', onClick: onDeleteMesh },
    ],
    View: [
      { label: 'Solid View', onClick: () => onChangeShading('solid') },
      { label: 'Wireframe View', onClick: () => onChangeShading('wireframe') },
      { label: 'Rendered PBR View', onClick: () => onChangeShading('rendered') },
    ],
    Object: [
      { label: 'Add 3D Cube', onClick: onAddCube },
      { label: 'Add 3D Camera', onClick: onAddCamera },
      { label: 'Loop Cut (L)', onClick: () => onChangeTool('loop-cut') },
      { label: 'Knife Cut (K)', onClick: () => onChangeTool('knife') },
    ],
    Animation: [
      { label: 'Play / Pause (Space)', onClick: onTogglePlay },
      { label: 'Motion Workspace', onClick: () => onChangeWorkspaceTab('Motion') },
    ],
    Effects: [
      { label: 'Composite FX', onClick: () => onChangeWorkspaceTab('Composite') },
      { label: 'Voice & Video AI', onClick: onOpenAiModal },
    ],
    Render: [
      { label: 'Render & Export HTML', onClick: onOpenExportModal },
      { label: 'Video Studio', onClick: onOpenVideoCreator },
    ],
    Window: [
      { label: 'Edit Layout', onClick: () => onChangeWorkspaceTab('Edit') },
      { label: '3D Modeling Layout', onClick: () => onChangeWorkspaceTab('3D') },
    ],
    Help: [
      { label: 'Shortcuts: V/G/R/S · 1/2/3 · X Delete', onClick: () => {} },
    ],
  };

  return (
    <header className="shrink-0 select-none z-40">
      {/* Row 1: App Branding + Menus + Workspace Tabs + Save/Render */}
      <div className="h-[42px] bg-[#141B29] border-b border-[#243047] px-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* Logo + Title */}
          <a
            href="#stage"
            className="flex items-center gap-2 text-white font-semibold tracking-tight whitespace-nowrap shrink-0"
          >
            <span className="w-6 h-6 rounded-md bg-gradient-to-br from-[#2D7FF9] to-[#1D4ED8] flex items-center justify-center shadow-sm">
              <Box className="w-3.5 h-3.5 text-white" />
            </span>
            <span className="text-[13.5px] font-bold text-slate-100">
              Motion Studio Pro
            </span>
          </a>

          {/* Menu Bar */}
          <nav
            aria-label="Studio menu bar"
            className="hidden xl:flex items-center gap-0.5 text-[11.5px] text-slate-300 relative"
          >
            {Object.keys(menuActions).map((menuName) => {
              const isOpen = openMenu === menuName;
              return (
                <div key={menuName} className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenMenu(isOpen ? null : menuName)
                    }
                    className={`px-2 py-1 rounded hover:bg-[#1E293B] hover:text-white transition-colors ${
                      isOpen ? 'bg-[#1E293B] text-white' : ''
                    }`}
                  >
                    {menuName}
                  </button>
                  {isOpen && (
                    <div
                      onMouseLeave={() => setOpenMenu(null)}
                      className="absolute left-0 top-full mt-1 w-52 rounded-lg bg-[#141B29] border border-[#2A3954] shadow-2xl py-1 z-50"
                    >
                      {menuActions[menuName].map((act) => (
                        <button
                          key={act.label}
                          type="button"
                          onClick={() => {
                            act.onClick();
                            setOpenMenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 text-[11.5px] text-slate-200 hover:bg-[#2563EB] hover:text-white transition-colors"
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Center Workspace Tabs */}
        <div
          role="tablist"
          aria-label="Workspace Switcher"
          className="flex items-center gap-1.5"
        >
          {WORKSPACE_TABS.map((tab) => {
            const active = workspaceTab === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`workspace-tab-${tab.toLowerCase().replace(/\s+/g, '-')}`}
                onClick={() => {
                  onChangeWorkspaceTab(tab);
                  if (tab === 'AI Studio') onOpenAiModal();
                }}
                className={`px-4 py-1 text-[11.5px] font-medium rounded-[6px] border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1D2B44] border-[#2D7FF9] text-white shadow-[0_0_0_1px_rgba(45,127,249,0.35)]'
                    : 'bg-[#192234] border-[#26334D] text-slate-300 hover:text-white hover:border-[#36486B]'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Right Actions: Save + Render */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="topbar-save-btn"
            onClick={onSaveProject}
            className="inline-flex items-center gap-1.5 px-4 py-1 text-[11.5px] font-medium rounded-[6px] bg-[#192234] hover:bg-[#222E45] border border-[#2A3852] text-slate-200 transition-colors cursor-pointer"
          >
            <Save className="w-3 h-3 text-slate-300 hidden sm:inline" />
            <span>Save</span>
          </button>
          <button
            type="button"
            data-testid="topbar-render-btn"
            onClick={onOpenExportModal}
            className="inline-flex items-center gap-1.5 px-4 py-1 text-[11.5px] font-semibold rounded-[6px] bg-[#2D7FF9] hover:bg-[#3B8BFF] text-white transition-colors shadow-[0_2px_10px_rgba(45,127,249,0.35)] cursor-pointer"
          >
            <span>Render</span>
          </button>
        </div>
      </div>

      {/* Row 2: Mode Selector + Quick Transform Icons + Vertex/Edge/Face + Shading */}
      <div className="h-[38px] bg-[#111723] border-b border-[#243047] px-3 flex items-center justify-between gap-3 overflow-x-auto">
        <div className="flex items-center gap-2">
          {/* Object Mode / Edit Mode Selector */}
          <div className="relative flex items-center">
            <select
              aria-label="Studio Interaction Mode"
              data-testid="studio-mode-select"
              value={studioMode}
              onChange={(e) => {
                const next = e.target.value as StudioMode;
                onChangeStudioMode(next);
                if (next === 'edit' && selectionMode === 'object') {
                  onChangeSelectionMode('vertex');
                }
              }}
              className="appearance-none pl-2.5 pr-7 py-1 text-[11.5px] font-medium rounded-[6px] bg-[#172030] border border-[#27354F] text-slate-200 hover:border-[#3A4D73] focus:outline-none cursor-pointer"
            >
              <option value="object">Object Mode</option>
              <option value="edit">Edit Mode</option>
            </select>
            <ChevronDown className="w-3 h-3 text-slate-400 absolute right-2 pointer-events-none" />
          </div>

          <div className="h-5 w-px bg-[#243047] mx-0.5" />

          {/* Quick Transform Tool Icons */}
          <div className="flex items-center gap-1">
            {(
              [
                {
                  tool: 'select' as EditorTool,
                  title: 'Select (V)',
                  icon: <MousePointer className="w-3.5 h-3.5" />,
                },
                {
                  tool: 'loop-cut' as EditorTool,
                  title: 'Box / Loop Cut (L)',
                  icon: <SquareDashed className="w-3.5 h-3.5" />,
                },
                {
                  tool: 'knife' as EditorTool,
                  title: '3D Cursor / Knife (K)',
                  icon: <Sliders className="w-3.5 h-3.5" />,
                },
                {
                  tool: 'move' as EditorTool,
                  title: 'Move (G)',
                  icon: <Move className="w-3.5 h-3.5" />,
                },
                {
                  tool: 'rotate' as EditorTool,
                  title: 'Rotate (R)',
                  icon: <RotateCw className="w-3.5 h-3.5" />,
                },
                {
                  tool: 'scale' as EditorTool,
                  title: 'Scale (S)',
                  icon: <Scaling className="w-3.5 h-3.5" />,
                },
                {
                  tool: 'extrude' as EditorTool,
                  title: 'Transform / Extrude (E)',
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
                  className={`w-7 h-7 rounded-[6px] flex items-center justify-center border transition-colors ${
                    active
                      ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                      : 'bg-[#172030] border-[#25324B] text-slate-300 hover:text-white hover:bg-[#1E2A3E]'
                  }`}
                >
                  {btn.icon}
                </button>
              );
            })}
          </div>

          <div className="h-5 w-px bg-[#243047] mx-0.5" />

          {/* Blender Vertex / Edge / Face Selection Mode Buttons */}
          <div
            role="group"
            aria-label="Mesh selection mode"
            className="flex items-center gap-1"
          >
            <button
              type="button"
              title="Vertex Select (1)"
              aria-label="Vertex Select (1)"
              aria-pressed={selectionMode === 'vertex'}
              data-testid="sel-mode-vertex"
              onClick={() => onChangeSelectionMode('vertex')}
              className={`w-7 h-7 rounded-[6px] flex items-center justify-center border transition-colors ${
                selectionMode === 'vertex'
                  ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                  : 'bg-[#172030] border-[#25324B] text-slate-300 hover:text-white'
              }`}
            >
              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none">
                <rect x="3" y="3" width="10" height="10" stroke="currentColor" strokeWidth="1.4" strokeOpacity="0.6" />
                <circle cx="3" cy="3" r="1.8" fill="currentColor" />
                <circle cx="13" cy="3" r="1.4" fill="currentColor" />
                <circle cx="13" cy="13" r="1.4" fill="currentColor" />
                <circle cx="3" cy="13" r="1.4" fill="currentColor" />
              </svg>
            </button>
            <button
              type="button"
              title="Edge Select (2)"
              aria-label="Edge Select (2)"
              aria-pressed={selectionMode === 'edge'}
              data-testid="sel-mode-edge"
              onClick={() => onChangeSelectionMode('edge')}
              className={`w-7 h-7 rounded-[6px] flex items-center justify-center border transition-colors ${
                selectionMode === 'edge'
                  ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                  : 'bg-[#172030] border-[#25324B] text-slate-300 hover:text-white'
              }`}
            >
              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none">
                <rect x="3" y="3" width="10" height="10" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.45" />
                <line x1="3" y1="3" x2="13" y2="13" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
              </svg>
            </button>
            <button
              type="button"
              title="Face Select (3)"
              aria-label="Face Select (3)"
              aria-pressed={selectionMode === 'face'}
              data-testid="sel-mode-face"
              onClick={() => onChangeSelectionMode('face')}
              className={`w-7 h-7 rounded-[6px] flex items-center justify-center border transition-colors ${
                selectionMode === 'face'
                  ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                  : 'bg-[#172030] border-[#25324B] text-slate-300 hover:text-white'
              }`}
            >
              <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none">
                <rect x="3" y="3" width="10" height="10" fill="currentColor" fillOpacity="0.32" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </button>
          </div>

          <div className="h-5 w-px bg-[#243047] mx-0.5" />

          {/* Shading Mode Spheres: Wireframe | Solid | Rendered */}
          <div className="flex items-center gap-1" role="group" aria-label="Viewport shading">
            <button
              type="button"
              title="Wireframe Shading"
              aria-label="Wireframe Shading"
              onClick={() => onChangeShading('wireframe')}
              className={`w-7 h-7 rounded-[6px] flex items-center justify-center border transition-colors ${
                shading === 'wireframe'
                  ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                  : 'bg-[#172030] border-[#25324B] text-slate-300 hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Solid Shading"
              aria-label="Solid Shading"
              onClick={() => onChangeShading('solid')}
              className={`w-7 h-7 rounded-[6px] flex items-center justify-center border transition-colors ${
                shading === 'solid'
                  ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                  : 'bg-[#172030] border-[#25324B] text-slate-300 hover:text-white'
              }`}
            >
              <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-slate-100 to-slate-500 border border-white/40 inline-block" />
            </button>
            <button
              type="button"
              title="Rendered PBR Shading"
              aria-label="Rendered PBR Shading"
              onClick={() => onChangeShading('rendered')}
              className={`w-7 h-7 rounded-[6px] flex items-center justify-center border transition-colors ${
                shading === 'rendered'
                  ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                  : 'bg-[#172030] border-[#25324B] text-slate-300 hover:text-white'
              }`}
            >
              <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-tr from-[#2563EB] via-sky-300 to-white border border-white/40 inline-block" />
            </button>
          </div>
        </div>

        {/* Right Quick Actions in Row 2 */}
        <div className="hidden md:flex items-center gap-1.5">
          <button
            type="button"
            title="Delete Selected Vertices / Edges / Faces (X)"
            aria-label="Delete Mesh Selection (X)"
            data-testid="tool-delete-mesh"
            onClick={onDeleteMesh}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#172030] hover:bg-rose-500/20 border border-[#25324B] hover:border-rose-400/50 text-[11px] text-rose-300 transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            <span>Delete</span>
          </button>
          <button
            type="button"
            title="Create / Import Video"
            onClick={onOpenVideoCreator}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#172030] hover:bg-[#1E2A3E] border border-[#25324B] text-[11px] text-slate-300 hover:text-white transition-colors"
          >
            <Clapperboard className="w-3 h-3 text-sky-400" />
            <span>Video</span>
          </button>
          <button
            type="button"
            title="Voice / Video AI Studio"
            onClick={onOpenAiModal}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#172030] hover:bg-[#1E2A3E] border border-[#25324B] text-[11px] text-slate-300 hover:text-white transition-colors"
          >
            <Mic className="w-3 h-3 text-[#2D7FF9]" />
            <span>AI Voice</span>
          </button>
        </div>
      </div>
    </header>
  );
};
