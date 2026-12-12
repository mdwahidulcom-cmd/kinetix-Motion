import type {
  Mesh2DTopology,
  ModifierType,
  MotionLayer,
  StudioModifier,
} from './types';
import {
  applyBevel2D,
  applyBevel3D,
  getLayerMesh2D,
  subdivideMesh3D,
  type EditableMesh3D,
} from './meshTopology';

export function createModifier(type: ModifierType): StudioModifier {
  const id = `mod_${type}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  switch (type) {
    case 'array':
      return {
        id,
        type,
        enabled: true,
        count: 3,
        offsetX: 14,
        offsetY: 4,
        offsetZ: 0,
      };
    case 'mirror':
      return {
        id,
        type,
        enabled: true,
        axis: 'x',
      };
    case 'solidify':
      return {
        id,
        type,
        enabled: true,
        thickness: 14,
      };
    case 'bevel':
      return {
        id,
        type,
        enabled: true,
        amount: 0.16,
        segments: 1,
      };
    case 'subsurf':
      return {
        id,
        type,
        enabled: true,
        levels: 1,
      };
    case 'wave':
      return {
        id,
        type,
        enabled: true,
        amplitude: 0.22,
        frequency: 2.5,
      };
  }
}

/**
 * Evaluates Blender-style modifier stack on an EditableMesh3D, returning all
 * resulting 3D renderable mesh instances (with Array clones, Mirror reflections,
 * Bevel, Subsurf, Solidify, and time-driven Wave vertex displacement).
 */
export function applyModifiersToMesh3D(
  baseMesh: EditableMesh3D,
  currentTime = 0
): EditableMesh3D[] {
  const mods = (baseMesh.modifiers || []).filter((m) => m.enabled);
  if (mods.length === 0) return [baseMesh];

  let instances: EditableMesh3D[] = [baseMesh];

  for (const mod of mods) {
    if (mod.type === 'bevel') {
      const amt = Math.max(0.04, Math.min(0.35, mod.amount ?? 0.14));
      instances = instances.map((m) => applyBevel3D(m, amt));
    } else if (mod.type === 'subsurf') {
      const lvls = Math.max(1, Math.min(2, mod.levels ?? 1));
      instances = instances.map((m) => {
        let out = m;
        for (let i = 0; i < lvls; i++) out = subdivideMesh3D(out);
        return out;
      });
    } else if (mod.type === 'solidify') {
      const th = (mod.thickness ?? 12) * 0.015;
      instances = instances.map((m) => ({
        ...m,
        scale: [
          m.scale[0] + th * 0.4,
          m.scale[1] + th * 0.4,
          m.scale[2] + th,
        ],
      }));
    } else if (mod.type === 'wave') {
      const amp = mod.amplitude ?? 0.22;
      const freq = mod.frequency ?? 2.5;
      instances = instances.map((m) => ({
        ...m,
        vertices: m.vertices.map((v) => [
          v[0],
          v[1] + Math.sin(v[0] * 3 + v[2] * 3 + currentTime * freq) * amp,
          v[2],
        ]),
      }));
    } else if (mod.type === 'mirror') {
      const axis = mod.axis || 'x';
      const nextList: EditableMesh3D[] = [];
      for (const m of instances) {
        nextList.push(m);
        if (axis === 'x' || axis === 'xy') {
          nextList.push({
            ...m,
            id: `${m.id}_mx`,
            position: [-m.position[0] - 1.5, m.position[1], m.position[2]],
            rotation: [m.rotation[0], -m.rotation[1], -m.rotation[2]],
          });
        }
        if (axis === 'y' || axis === 'xy') {
          nextList.push({
            ...m,
            id: `${m.id}_my`,
            position: [m.position[0], m.position[1], -m.position[2] - 1.5],
            rotation: [-m.rotation[0], m.rotation[1], m.rotation[2]],
          });
        }
      }
      instances = nextList;
    } else if (mod.type === 'array') {
      const count = Math.max(1, Math.min(8, mod.count ?? 3));
      const ox = (mod.offsetX ?? 14) * 0.12;
      const oy = (mod.offsetY ?? 0) * 0.1;
      const oz = (mod.offsetZ ?? 0) * 0.12;
      const nextList: EditableMesh3D[] = [];
      for (const m of instances) {
        for (let i = 0; i < count; i++) {
          nextList.push({
            ...m,
            id: i === 0 ? m.id : `${m.id}_arr_${i}`,
            position: [
              m.position[0] + ox * i,
              m.position[1] + oy * i,
              m.position[2] + oz * i,
            ],
          });
        }
      }
      instances = nextList;
    }
  }

  return instances;
}

export interface Modifier2DInstance {
  key: string;
  dxPct: number;
  dyPct: number;
  scaleX: number;
  scaleY: number;
  opacityMul: number;
  rotateOffset: number;
}

export interface Modifier2DEvaluation {
  mesh: Mesh2DTopology;
  solidifyLayers: number;
  solidifyOffsetPx: number;
  waveTiltDeg: number;
  waveScaleOffset: number;
  instances: Modifier2DInstance[];
}

export function evaluate2DModifiers(
  layer: MotionLayer,
  currentTime: number
): Modifier2DEvaluation {
  const mods = (layer.modifiers || []).filter((m) => m.enabled);
  let mesh: Mesh2DTopology = getLayerMesh2D(layer.type, layer.mesh);
  let solidifyLayers = 0;
  let solidifyOffsetPx = 0;
  let waveTiltDeg = 0;
  let waveScaleOffset = 0;

  let instances: Modifier2DInstance[] = [
    {
      key: 'base',
      dxPct: 0,
      dyPct: 0,
      scaleX: 1,
      scaleY: 1,
      opacityMul: 1,
      rotateOffset: 0,
    },
  ];

  for (const mod of mods) {
    if (mod.type === 'bevel') {
      const amt = Math.max(0.05, Math.min(0.32, mod.amount ?? 0.16));
      mesh = applyBevel2D(mesh, 'face', [], amt);
    } else if (mod.type === 'subsurf') {
      const lvls = Math.max(1, Math.min(2, mod.levels ?? 1));
      for (let i = 0; i < lvls; i++) {
        mesh = applyBevel2D(mesh, 'face', [], 0.22);
      }
    } else if (mod.type === 'solidify') {
      const th = Math.max(2, Math.min(36, mod.thickness ?? 14));
      solidifyLayers = Math.max(2, Math.min(6, Math.round(th / 4)));
      solidifyOffsetPx = th;
    } else if (mod.type === 'wave') {
      const amp = mod.amplitude ?? 0.22;
      const freq = mod.frequency ?? 2.5;
      const s = Math.sin(currentTime * freq);
      waveTiltDeg += s * amp * 26;
      waveScaleOffset += Math.cos(currentTime * freq) * amp * 0.18;
    } else if (mod.type === 'mirror') {
      const axis = mod.axis || 'x';
      const next: Modifier2DInstance[] = [];
      for (const inst of instances) {
        next.push(inst);
        if (axis === 'x' || axis === 'xy') {
          next.push({
            ...inst,
            key: `${inst.key}_mx`,
            dxPct: inst.dxPct + 22,
            scaleX: inst.scaleX * -1,
            opacityMul: inst.opacityMul * 0.82,
          });
        }
        if (axis === 'y' || axis === 'xy') {
          next.push({
            ...inst,
            key: `${inst.key}_my`,
            dyPct: inst.dyPct + 22,
            scaleY: inst.scaleY * -1,
            opacityMul: inst.opacityMul * 0.82,
          });
        }
      }
      instances = next;
    } else if (mod.type === 'array') {
      const count = Math.max(1, Math.min(8, mod.count ?? 3));
      const ox = mod.offsetX ?? 12;
      const oy = mod.offsetY ?? 4;
      const next: Modifier2DInstance[] = [];
      for (const inst of instances) {
        for (let i = 0; i < count; i++) {
          next.push({
            ...inst,
            key: i === 0 ? inst.key : `${inst.key}_a${i}`,
            dxPct: inst.dxPct + ox * i,
            dyPct: inst.dyPct + oy * i,
            opacityMul: inst.opacityMul * (i === 0 ? 1 : Math.max(0.35, 1 - i * 0.12)),
          });
        }
      }
      instances = next;
    }
  }

  return {
    mesh,
    solidifyLayers,
    solidifyOffsetPx,
    waveTiltDeg,
    waveScaleOffset,
    instances,
  };
}
