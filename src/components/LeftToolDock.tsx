import React from 'react';
import {
  Box,
  Camera,
  Crosshair,
  Grid2X2,
  Image as ImageIcon,
  Lightbulb,
  MousePointer,
  Move,
  Pencil,
  Plus,
  RotateCw,
  Ruler,
  Scaling,
  Spline,
  Type,
} from 'lucide-react';
import type { EditorTool, LayerType, MotionLayer } from '../engine/types';

interface LeftToolDockProps {
  activeTool: EditorTool;
  onChangeTool: (tool: EditorTool) => void;
  onTriggerLoopCut: () => void;
  onTriggerExtrude: () => void;
  onTriggerInsetFace: () => void;
  onTriggerBevel: () => void;
  onTriggerSubdivide: () => void;
  onTriggerDeleteMesh: () => void;
  onResetMesh: () => void;
  onAddLayer: (type: LayerType, overrides?: Partial<MotionLayer>) => void;
}

export const LeftToolDock: React.FC<LeftToolDockProps> = ({
  activeTool,
  onChangeTool,
  onTriggerSubdivide,
  onAddLayer,
}) => {
  const topTools: Array<{
    id: string;
    label: string;
    tool: EditorTool;
    testId?: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'select',
      label: 'Select',
      tool: 'select',
      testId: 'tool-select',
      icon: <MousePointer className="w-3.5 h-3.5" />,
    },
    {
      id: 'cursor',
      label: '3D Cursor',
      tool: 'inset',
      testId: 'tool-inset',
      icon: <Crosshair className="w-3.5 h-3.5" />,
    },
    {
      id: 'move',
      label: 'Move',
      tool: 'move',
      testId: 'tool-move',
      icon: <Move className="w-3.5 h-3.5" />,
    },
    {
      id: 'rotate',
      label: 'Rotate',
      tool: 'rotate',
      testId: 'tool-rotate',
      icon: <RotateCw className="w-3.5 h-3.5" />,
    },
    {
      id: 'scale',
      label: 'Scale',
      tool: 'scale',
      testId: 'tool-scale',
      icon: <Scaling className="w-3.5 h-3.5" />,
    },
    {
      id: 'transform',
      label: 'Transform',
      tool: 'extrude',
      testId: 'tool-extrude',
      icon: <Grid2X2 className="w-3.5 h-3.5" />,
    },
  ];

  const bottomTools: Array<{
    id: string;
    label: string;
    active?: boolean;
    testId?: string;
    icon: React.ReactNode;
    onClick: () => void;
  }> = [
    {
      id: 'annotate',
      label: 'Annotate',
      active: activeTool === 'knife',
      testId: 'tool-knife',
      icon: <Pencil className="w-3.5 h-3.5" />,
      onClick: () => onChangeTool('knife'),
    },
    {
      id: 'measure',
      label: 'Measure',
      active: activeTool === 'loop-cut',
      testId: 'tool-loop-cut',
      icon: <Ruler className="w-3.5 h-3.5" />,
      onClick: () => onChangeTool('loop-cut'),
    },
    {
      id: 'add',
      label: 'Add',
      icon: <Plus className="w-3.5 h-3.5" />,
      onClick: () =>
        onAddLayer('mesh-3d', {
          name: 'Cube.New',
          content: { title: 'Cube', meshPrimitive: 'cube' },
        }),
    },
    {
      id: 'mesh',
      label: 'Mesh',
      testId: 'tool-subdivide',
      icon: <Box className="w-3.5 h-3.5" />,
      onClick: onTriggerSubdivide,
    },
    {
      id: 'curve',
      label: 'Curve',
      icon: <Spline className="w-3.5 h-3.5" />,
      onClick: () => onAddLayer('shape-circle'),
    },
    {
      id: 'text',
      label: 'Text',
      icon: <Type className="w-3.5 h-3.5" />,
      onClick: () =>
        onAddLayer('visual-card', {
          name: 'Text Layer',
          content: { title: 'Motion Title', subtitle: 'Editable graphic block' },
        }),
    },
    {
      id: 'image',
      label: 'Image',
      icon: <ImageIcon className="w-3.5 h-3.5" />,
      onClick: () => onAddLayer('media-frame'),
    },
    {
      id: 'camera',
      label: 'Camera',
      icon: <Camera className="w-3.5 h-3.5" />,
      onClick: () => onAddLayer('camera-3d'),
    },
    {
      id: 'light',
      label: 'Light',
      icon: <Lightbulb className="w-3.5 h-3.5" />,
      onClick: () => onAddLayer('shape-ring'),
    },
  ];

  return (
    <aside
      aria-label="Motion Studio Tool Rail"
      className="w-full lg:w-[50px] shrink-0 bg-[#141B29] border border-[#243047] rounded-[8px] px-1 py-1 flex lg:flex-col items-center justify-between gap-[1px] overflow-x-auto lg:overflow-y-auto"
    >
      {topTools.map((item) => {
        const isActive = activeTool === item.tool;
        return (
          <button
            key={item.id}
            type="button"
            title={item.label}
            aria-label={item.label}
            aria-pressed={isActive}
            data-testid={item.testId}
            onClick={() => onChangeTool(item.tool)}
            className={`w-[42px] py-[3px] px-0.5 rounded-[5px] flex flex-col items-center justify-center gap-[1px] transition-colors shrink-0 ${
              isActive
                ? 'bg-[#2563EB] text-white shadow-[0_2px_10px_rgba(37,99,235,0.4)]'
                : 'text-slate-300 hover:text-white hover:bg-[#1C2538]'
            }`}
          >
            <span className="[&>svg]:w-3 [&>svg]:h-3">{item.icon}</span>
            <span className="text-[8px] leading-[10px] tracking-tight truncate w-full text-center">
              {item.label}
            </span>
          </button>
        );
      })}

      <div className="hidden lg:block w-8 h-px bg-[#243047] my-[2px] shrink-0" />

      {bottomTools.map((item) => (
        <button
          key={item.id}
          type="button"
          title={item.label}
          aria-label={item.label}
          data-testid={item.testId}
          onClick={item.onClick}
          className={`w-[42px] py-[3px] px-0.5 rounded-[5px] flex flex-col items-center justify-center gap-[1px] transition-colors shrink-0 ${
            item.active
              ? 'bg-[#2563EB] text-white'
              : 'text-slate-300 hover:text-white hover:bg-[#1C2538]'
          }`}
        >
          <span className="[&>svg]:w-3 [&>svg]:h-3">{item.icon}</span>
          <span className="text-[8px] leading-[10px] tracking-tight truncate w-full text-center">
            {item.label}
          </span>
        </button>
      ))}
    </aside>
  );
};
