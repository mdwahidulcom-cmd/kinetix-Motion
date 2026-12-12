import type {
  AnimatableProperty,
  BezierHandles,
  EasingType,
  EvaluatedCameraState,
  EvaluatedLayerState,
  Keyframe,
  MotionLayer,
} from './types';

export const EASING_PRESETS: Record<
  Exclude<EasingType, 'custom' | 'stepped' | 'spring'>,
  BezierHandles
> = {
  linear: { x1: 0, y1: 0, x2: 1, y2: 1 },
  easeIn: { x1: 0.42, y1: 0, x2: 1, y2: 1 },
  easeOut: { x1: 0, y1: 0, x2: 0.2, y2: 1 },
  easeInOut: { x1: 0.42, y1: 0, x2: 0.58, y2: 1 },
};

function clamp01(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

function cubicBezierAxis(t: number, p1: number, p2: number): number {
  const u = 1 - t;
  return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t;
}

function cubicBezierDerivative(t: number, p1: number, p2: number): number {
  const u = 1 - t;
  return 3 * u * u * p1 + 6 * u * t * (p2 - p1) + 3 * t * t * (1 - p2);
}

/**
 * Evaluates a standard CSS cubic-bezier(x1, y1, x2, y2) curve at progress x in [0, 1].
 */
export function solveCubicBezier(
  x: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const targetX = clamp01(x);
  if (targetX === 0) return 0;
  if (targetX === 1) return 1;

  // Newton-Raphson first, fallback to bisection for steep curves
  let t = targetX;
  for (let i = 0; i < 8; i++) {
    const err = cubicBezierAxis(t, x1, x2) - targetX;
    if (Math.abs(err) < 1e-5) {
      return cubicBezierAxis(t, y1, y2);
    }
    const deriv = cubicBezierDerivative(t, x1, x2);
    if (Math.abs(deriv) < 1e-6) break;
    t -= err / deriv;
    if (t < 0 || t > 1) break;
  }

  let lo = 0;
  let hi = 1;
  t = targetX;
  for (let i = 0; i < 16; i++) {
    const currentX = cubicBezierAxis(t, x1, x2);
    if (Math.abs(currentX - targetX) < 1e-5) break;
    if (targetX > currentX) {
      lo = t;
    } else {
      hi = t;
    }
    t = 0.5 * (lo + hi);
  }

  return cubicBezierAxis(t, y1, y2);
}

export function evaluateEasing(
  progress: number,
  easing: EasingType,
  bezier?: BezierHandles
): number {
  const t = clamp01(progress);
  if (t === 0) return 0;
  if (t === 1) return 1;

  switch (easing) {
    case 'linear':
      return t;
    case 'easeIn':
      return solveCubicBezier(t, 0.42, 0, 1, 1);
    case 'easeOut':
      return solveCubicBezier(t, 0, 0, 0.2, 1);
    case 'easeInOut':
      return solveCubicBezier(t, 0.42, 0, 0.58, 1);
    case 'spring': {
      // Damped harmonic spring curve with subtle overshoot
      const decay = Math.exp(-6.5 * t);
      return 1 - decay * Math.cos(10.5 * t);
    }
    case 'stepped':
      return t >= 1 ? 1 : Math.floor(t * 4) / 4;
    case 'custom': {
      const b = bezier ?? EASING_PRESETS.easeInOut;
      return solveCubicBezier(t, b.x1, b.y1, b.x2, b.y2);
    }
  }
}

export function sortKeyframes(keyframes: Keyframe[]): Keyframe[] {
  return [...keyframes].sort((a, b) => a.time - b.time);
}

export function interpolateProperty(
  keyframes: Keyframe[] | undefined,
  baseValue: number,
  time: number
): number {
  if (!keyframes || keyframes.length === 0) {
    return baseValue;
  }

  const sorted = sortKeyframes(keyframes);
  if (time <= sorted[0].time) {
    return sorted[0].value;
  }
  const last = sorted[sorted.length - 1];
  if (time >= last.time) {
    return last.value;
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const k0 = sorted[i];
    const k1 = sorted[i + 1];
    if (time >= k0.time && time <= k1.time) {
      const span = k1.time - k0.time;
      if (span <= 1e-6) return k1.value;
      const rawProgress = (time - k0.time) / span;
      const eased = evaluateEasing(rawProgress, k0.easing, k0.bezier);
      return k0.value + (k1.value - k0.value) * eased;
    }
  }

  return last.value;
}

export function evaluateLayerTransform(
  layer: MotionLayer,
  time: number
): EvaluatedLayerState {
  const active =
    layer.visible && time >= layer.startTime && time <= layer.endTime;

  const spatial = layer.spatial3D ?? { z: 0, rotateX: 0, rotateY: 0 };

  return {
    active,
    x: interpolateProperty(layer.keyframes.x, layer.baseTransform.x, time),
    y: interpolateProperty(layer.keyframes.y, layer.baseTransform.y, time),
    scale: interpolateProperty(
      layer.keyframes.scale,
      layer.baseTransform.scale,
      time
    ),
    rotation: interpolateProperty(
      layer.keyframes.rotation,
      layer.baseTransform.rotation,
      time
    ),
    opacity: interpolateProperty(
      layer.keyframes.opacity,
      layer.baseTransform.opacity,
      time
    ),
    blur: interpolateProperty(
      layer.keyframes.blur,
      layer.baseTransform.blur,
      time
    ),
    z: spatial.z ?? 0,
    rotateX: spatial.rotateX ?? 0,
    rotateY: spatial.rotateY ?? 0,
  };
}

/**
 * Evaluates a layer's world transform including Null Object / Parent hierarchy chaining.
 */
export function evaluateWorldLayerTransform(
  layer: MotionLayer,
  allLayers: MotionLayer[],
  time: number
): EvaluatedLayerState {
  const local = evaluateLayerTransform(layer, time);
  if (!layer.parentId) return local;

  const visited = new Set<string>([layer.id]);
  let x = local.x;
  let y = local.y;
  let z = local.z;
  let scale = local.scale;
  let rotation = local.rotation;
  let rotateX = local.rotateX;
  let rotateY = local.rotateY;

  let curParentId: string | null | undefined = layer.parentId;
  while (curParentId && !visited.has(curParentId)) {
    visited.add(curParentId);
    const parent = allLayers.find((l) => l.id === curParentId);
    if (!parent) break;
    const pState = evaluateLayerTransform(parent, time);
    // Offset relative to neutral center (50, 50)
    x += pState.x - 50;
    y += pState.y - 50;
    z += pState.z;
    scale *= pState.scale;
    rotation += pState.rotation;
    rotateX += pState.rotateX;
    rotateY += pState.rotateY;
    curParentId = parent.parentId;
  }

  return {
    ...local,
    x,
    y,
    z,
    scale,
    rotation,
    rotateX,
    rotateY,
  };
}

export function evaluateCameraState(
  allLayers: MotionLayer[],
  time: number
): EvaluatedCameraState {
  const cam = allLayers.find(
    (l) =>
      l.type === 'camera-3d' &&
      l.visible &&
      time >= l.startTime &&
      time <= l.endTime
  );
  if (!cam) {
    return {
      active: false,
      x: 50,
      y: 50,
      z: 0,
      scale: 1,
      rotateX: 0,
      rotateY: 0,
      rotateZ: 0,
      fov: 950,
    };
  }
  const st = evaluateWorldLayerTransform(cam, allLayers, time);
  return {
    active: true,
    x: st.x,
    y: st.y,
    z: st.z,
    scale: st.scale,
    rotateX: st.rotateX,
    rotateY: st.rotateY,
    rotateZ: st.rotation,
    fov: cam.spatial3D?.fov ?? 950,
  };
}

export function samplePropertyCurve(
  keyframes: Keyframe[] | undefined,
  baseValue: number,
  duration: number,
  steps = 80
): Array<{ time: number; value: number }> {
  const safeDuration = Math.max(0.5, duration);
  const points: Array<{ time: number; value: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * safeDuration;
    points.push({
      time: t,
      value: interpolateProperty(keyframes, baseValue, t),
    });
  }
  return points;
}

export function hasKeyframeNear(
  keyframes: Keyframe[] | undefined,
  time: number,
  epsilon = 0.06
): Keyframe | undefined {
  if (!keyframes) return undefined;
  return keyframes.find((k) => Math.abs(k.time - time) <= epsilon);
}

export function upsertKeyframe(
  keyframes: Keyframe[] | undefined,
  time: number,
  value: number,
  easing: EasingType = 'easeInOut',
  bezier?: BezierHandles
): Keyframe[] {
  const list = keyframes ? [...keyframes] : [];
  const roundedTime = Math.round(time * 100) / 100;
  const existingIdx = list.findIndex((k) => Math.abs(k.time - roundedTime) <= 0.06);

  if (existingIdx >= 0) {
    list[existingIdx] = {
      ...list[existingIdx],
      value,
      easing: easing ?? list[existingIdx].easing,
      bezier: bezier ?? list[existingIdx].bezier,
    };
  } else {
    list.push({
      id: `kf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      time: roundedTime,
      value,
      easing,
      bezier,
    });
  }

  return sortKeyframes(list);
}

export function removeKeyframe(
  keyframes: Keyframe[] | undefined,
  keyframeId: string
): Keyframe[] {
  if (!keyframes) return [];
  return keyframes.filter((k) => k.id !== keyframeId);
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const hundredths = Math.floor((safe % 1) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export const PROPERTY_META: Record<
  AnimatableProperty,
  { label: string; min: number; max: number; step: number; unit: string }
> = {
  x: { label: 'Position X', min: 0, max: 100, step: 0.5, unit: '%' },
  y: { label: 'Position Y', min: 0, max: 100, step: 0.5, unit: '%' },
  scale: { label: 'Scale', min: 0.2, max: 2.2, step: 0.05, unit: 'x' },
  rotation: { label: 'Rotation', min: -180, max: 180, step: 1, unit: 'deg' },
  opacity: { label: 'Opacity', min: 0, max: 100, step: 1, unit: '%' },
  blur: { label: 'Blur', min: 0, max: 24, step: 0.5, unit: 'px' },
};

export const DEFAULT_LAYER_MASK = {
  enabled: false,
  shape: 'rounded' as const,
  x: 50,
  y: 50,
  width: 82,
  height: 82,
  radius: 16,
};

export function computeMaskClipPath(
  mask?: MotionLayer['mask']
): string | undefined {
  if (!mask || !mask.enabled) return undefined;

  const w = Math.max(5, Math.min(100, mask.width));
  const h = Math.max(5, Math.min(100, mask.height));
  const cx = Math.max(0, Math.min(100, mask.x));
  const cy = Math.max(0, Math.min(100, mask.y));

  if (mask.shape === 'circle') {
    const rx = (w / 2).toFixed(1);
    const ry = (h / 2).toFixed(1);
    return `ellipse(${rx}% ${ry}% at ${cx.toFixed(1)}% ${cy.toFixed(1)}%)`;
  }

  if (mask.shape === 'diagonal') {
    const halfW = w / 2;
    const halfH = h / 2;
    const left = Math.max(0, cx - halfW);
    const right = Math.min(100, cx + halfW);
    const top = Math.max(0, cy - halfH);
    const bottom = Math.min(100, cy + halfH);
    const skew = Math.min(18, w * 0.2);
    return `polygon(${Math.min(100, left + skew).toFixed(1)}% ${top.toFixed(1)}%, ${right.toFixed(1)}% ${top.toFixed(1)}%, ${Math.max(0, right - skew).toFixed(1)}% ${bottom.toFixed(1)}%, ${left.toFixed(1)}% ${bottom.toFixed(1)}%)`;
  }

  const top = Math.max(0, cy - h / 2);
  const bottom = Math.max(0, 100 - (cy + h / 2));
  const left = Math.max(0, cx - w / 2);
  const right = Math.max(0, 100 - (cx + w / 2));

  if (mask.shape === 'rounded') {
    const rad = Math.max(0, Math.min(50, mask.radius));
    return `inset(${top.toFixed(1)}% ${right.toFixed(1)}% ${bottom.toFixed(1)}% ${left.toFixed(1)}% round ${rad}%)`;
  }

  return `inset(${top.toFixed(1)}% ${right.toFixed(1)}% ${bottom.toFixed(1)}% ${left.toFixed(1)}%)`;
}

export function splitLayerAtTime(
  layer: MotionLayer,
  splitTime: number
): [MotionLayer, MotionLayer] | null {
  const minSegment = 0.25;
  if (
    splitTime <= layer.startTime + minSegment ||
    splitTime >= layer.endTime - minSegment
  ) {
    return null;
  }

  const roundedSplit = Math.round(splitTime * 100) / 100;

  const firstHalf: MotionLayer = {
    ...layer,
    endTime: roundedSplit,
  };

  const clipElapsed = roundedSplit - layer.startTime;
  const nextTrimStart = (layer.content.videoTrimStart ?? 0) + clipElapsed;

  const secondHalf: MotionLayer = {
    ...JSON.parse(JSON.stringify(layer)),
    id: `${layer.id}_split_${Date.now().toString(36)}`,
    name: `${layer.name} (2)`,
    startTime: roundedSplit,
    endTime: layer.endTime,
    content: {
      ...layer.content,
      videoTrimStart:
        layer.type === 'video-clip' ? Number(nextTrimStart.toFixed(2)) : undefined,
    },
  };

  return [firstHalf, secondHalf];
}

