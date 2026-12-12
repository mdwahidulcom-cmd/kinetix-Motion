export type AnimatableProperty =
  | 'x'
  | 'y'
  | 'scale'
  | 'rotation'
  | 'opacity'
  | 'blur';

export type EasingType =
  | 'linear'
  | 'easeIn'
  | 'easeOut'
  | 'easeInOut'
  | 'spring'
  | 'stepped'
  | 'custom';

export interface BezierHandles {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Keyframe {
  id: string;
  time: number; // seconds
  value: number;
  easing: EasingType;
  bezier?: BezierHandles;
}

export type LayerType =
  | 'video-clip'
  | 'visual-card'
  | 'icon-node'
  | 'metric-ring'
  | 'bar-chart'
  | 'flow-diagram'
  | 'media-frame'
  | 'html-custom'
  | 'shape-circle'
  | 'shape-rect'
  | 'shape-star'
  | 'shape-ring'
  | 'camera-3d'
  | 'null-3d'
  | 'mesh-3d';

export type MaskShape = 'rect' | 'circle' | 'rounded' | 'diagonal';

export interface LayerMask {
  enabled: boolean;
  shape: MaskShape;
  x: number; // % center (0 - 100)
  y: number; // % center (0 - 100)
  width: number; // % (10 - 100)
  height: number; // % (10 - 100)
  radius: number; // % corner radius for rounded (0 - 50)
}

export type CardEffect =
  | 'glass-frost'
  | 'obsidian-edge'
  | 'bento-slate'
  | 'editorial-wire'
  | 'amber-halo'
  | 'none';

export type HoverEffect =
  | 'lift-glow'
  | 'tilt-3d'
  | 'shimmer-sweep'
  | 'magnetic-scale'
  | 'border-pulse'
  | 'none';

export type TransitionEffect =
  | 'spring-pop'
  | 'slide-up'
  | 'blur-resolve'
  | 'clip-wipe'
  | 'none';

export interface TransformValues {
  x: number; // % of stage width (0 - 100)
  y: number; // % of stage height (0 - 100)
  scale: number; // 1 = 100%
  rotation: number; // degrees
  opacity: number; // 0 - 100
  blur: number; // px
}

export interface Spatial3DConfig {
  z: number; // -400 to +400 px
  rotateX: number; // -85 to 85 deg
  rotateY: number; // -85 to 85 deg
  fov?: number; // camera perspective distance (400..1600)
}

export interface FlowNodeItem {
  label: string;
  icon: string;
}

export interface LayerContent {
  title?: string;
  subtitle?: string;
  iconName?: string;
  iconSvg?: string;
  imageUrl?: string;
  videoUrl?: string;
  videoTrimStart?: number;
  muted?: boolean;
  metricValue?: number;
  metricUnit?: string;
  chartBars?: number[];
  flowNodes?: FlowNodeItem[];
  htmlSnippet?: string;
  meshPrimitive?: 'cube' | 'prism' | 'bevel-card' | 'ring';
}

export interface LayerStyle {
  cardEffect: CardEffect;
  hoverEffect: HoverEffect;
  transitionEffect: TransitionEffect;
  tailwindClasses: string;
  accentColor: string;
  width: number; // px reference at 1280x720 stage
  height?: number;
  // Alight Motion Shape / Glow / Border customizations
  fillColor?: string;
  glowColor?: string;
  glowIntensity?: number; // 0 - 100
  glowSpread?: number; // 0 - 80 px
  strokeColor?: string;
  strokeWidth?: number; // 0 - 12 px
  cornerRadius?: number; // 0 - 60 px
}

export type SelectionMode = 'object' | 'vertex' | 'edge' | 'face';

export type EditorTool =
  | 'select'
  | 'move'
  | 'rotate'
  | 'scale'
  | 'extrude'
  | 'inset'
  | 'bevel'
  | 'loop-cut'
  | 'knife';

export type ViewportDimension = '2d' | '3d';

export type ModifierType =
  | 'array'
  | 'mirror'
  | 'solidify'
  | 'bevel'
  | 'subsurf'
  | 'wave';

export interface StudioModifier {
  id: string;
  type: ModifierType;
  enabled: boolean;
  count?: number; // array count (2..8)
  offsetX?: number; // array offset
  offsetY?: number;
  offsetZ?: number;
  axis?: 'x' | 'y' | 'xy'; // mirror / wave axis
  thickness?: number; // solidify depth
  amount?: number; // bevel amount
  segments?: number; // bevel segments
  levels?: number; // subdivision levels (1..2)
  amplitude?: number; // wave height
  frequency?: number; // wave speed
}

export interface MeshVertex2D {
  id: string;
  x: number; // % inside layer box (can extend beyond 0..100 when extruded!)
  y: number; // % inside layer box
}

export interface MeshCutLine2D {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Mesh2DTopology {
  vertices: MeshVertex2D[];
  faces?: number[][]; // polygon vertex index loops (supports real Loop Cut, Extrude, Bevel, Subdiv)
  insetRatio: number; // 0 = no inset face, 0.05..0.42 = inner face inset
  cutLines: MeshCutLine2D[];
  tiltX?: number; // CSS 3D rotateX deg
  tiltY?: number; // CSS 3D rotateY deg
  extrudeDepth?: number; // 2.5D extrude Z depth
  bevelSegments?: number; // 1..4 segments for corner bevels
}

export interface MotionLayer {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  locked: boolean;
  parentId?: string | null; // Link to Null Object or parent layer
  startTime: number;
  endTime: number;
  zIndex: number;
  trackColor: string;
  baseTransform: TransformValues;
  spatial3D?: Spatial3DConfig;
  keyframes: Partial<Record<AnimatableProperty, Keyframe[]>>;
  content: LayerContent;
  style: LayerStyle;
  mask?: LayerMask;
  mesh?: Mesh2DTopology;
  modifiers?: StudioModifier[];
}

export interface VoiceCue {
  id: string;
  startTime: number;
  endTime: number;
  text: string;
  visualIntent: string;
  energy?: number;
}

export interface MotionProject {
  id: string;
  title: string;
  duration: number;
  fps?: number;
  aspectRatio: '16:9' | '9:16' | '1:1';
  background: string;
  mediaKind?: 'audio' | 'video' | 'prompt';
  audioName?: string;
  audioUrl?: string;
  waveform: number[];
  voiceCues: VoiceCue[];
  layers: MotionLayer[];
}

export interface EvaluatedLayerState extends TransformValues {
  active: boolean;
  z: number;
  rotateX: number;
  rotateY: number;
}

export interface EvaluatedCameraState {
  active: boolean;
  x: number; // % offset from 50
  y: number; // % offset from 50
  z: number; // px zoom/depth
  scale: number;
  rotateX: number;
  rotateY: number;
  rotateZ: number;
  fov: number;
}
